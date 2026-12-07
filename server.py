#!/usr/bin/env python3
"""Serve the SnapBuddy Raspberry Pi OS Lite photobooth locally."""
from __future__ import annotations

import argparse
import base64
import binascii
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

APP_DIR = Path(__file__).resolve().parent
PHOTO_DIR = Path(os.environ.get("SNAPBUDDY_PHOTOS", Path.home() / "Pictures" / "SnapBuddy")).expanduser()
MAX_POST_BYTES = 18 * 1024 * 1024
CAMERA_LOCK = threading.Lock()
PRINTER_LOCK = threading.Lock()
D21_COOLDOWN_SECONDS = 6.0
LAST_D21_JOB_FINISHED = 0.0


class SnapBuddyHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/camera/snapshot":
            camera = shutil.which("rpicam-still")
            if not camera:
                return self.send_error(503, "rpicam-still is not installed")
            try:
                with CAMERA_LOCK:
                    result = subprocess.run(
                        [camera, "-n", "-t", "1", "--width", "640", "--height", "480", "--quality", "80", "-o", "-"],
                        check=True, capture_output=True, timeout=12,
                    )
                if not result.stdout.startswith(b"\xff\xd8"):
                    return self.send_error(502, "Camera did not return a JPEG image")
                self.send_response(200)
                self.send_header("Content-Type", "image/jpeg")
                self.send_header("Content-Length", str(len(result.stdout)))
                self.end_headers()
                self.wfile.write(result.stdout)
            except (subprocess.SubprocessError, OSError) as exc:
                return self.send_error(503, f"Arducam capture failed: {exc}")
            return
        if path == "/api/photos":
            PHOTO_DIR.mkdir(parents=True, exist_ok=True)
            photos = []
            for photo in sorted(PHOTO_DIR.glob("*.png"), key=lambda p: p.stat().st_mtime, reverse=True):
                created = datetime.fromtimestamp(photo.stat().st_mtime, tz=timezone.utc).isoformat()
                photos.append({"name": photo.name, "url": f"/photos/{photo.name}", "created": created})
            return self._json(photos)
        if path.startswith("/photos/"):
            name = unquote(path.removeprefix("/photos/"))
            if not re.fullmatch(r"snapbuddy-[A-Za-z0-9_.-]+\.png", name):
                return self.send_error(404)
            target = (PHOTO_DIR / name).resolve()
            try:
                target.relative_to(PHOTO_DIR.resolve())
            except ValueError:
                return self.send_error(404)
            if not target.is_file():
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(target.stat().st_size))
            self.send_header("Content-Disposition", f'inline; filename="{name}"')
            self.end_headers()
            with target.open("rb") as file:
                self.wfile.write(file.read())
            return
        if path == "/":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path not in ("/api/photos", "/api/printer/d21"):
            return self.send_error(404)
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.send_error(400, "Invalid Content-Length")
        if length <= 0 or length > MAX_POST_BYTES:
            return self.send_error(413, "Photo is empty or larger than the 18 MB limit")
        try:
            payload = json.loads(self.rfile.read(length))
            data_url = payload["image"]
            if not isinstance(data_url, str) or not data_url.startswith("data:image/png;base64,"):
                raise ValueError("Expected a PNG image data URL")
            image_bytes = base64.b64decode(data_url.split(",", 1)[1], validate=True)
        except (json.JSONDecodeError, KeyError, TypeError, ValueError, binascii.Error):
            return self.send_error(400, "Could not read the photo image")
        if not image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return self.send_error(400, "The uploaded file is not a PNG image")
        if path == "/api/printer/d21":
            return self._print_d21(image_bytes)
        PHOTO_DIR.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        target = PHOTO_DIR / f"snapbuddy-{timestamp}.png"
        target.write_bytes(image_bytes)
        response = {"name": target.name, "url": f"/photos/{target.name}", "created": datetime.now(timezone.utc).isoformat()}
        self._json(response, status=201)

    def _print_d21(self, image_bytes: bytes) -> None:
        global LAST_D21_JOB_FINISHED
        sender = APP_DIR / "printer_tools" / "luckprinter_d21.py"
        if not sender.is_file():
            return self._json({"ok": False, "message": "The D21 print helper is missing."}, status=503)
        temp_path = None
        try:
            with tempfile.NamedTemporaryFile(prefix="snapbuddy-", suffix=".png", delete=False) as image_file:
                image_file.write(image_bytes)
                temp_path = image_file.name
            command = [
                sys.executable, str(sender), "image", temp_path,
                "--width", "384", "--density", "1", "--dither",
            ]
            with PRINTER_LOCK:
                cooldown = D21_COOLDOWN_SECONDS - (time.monotonic() - LAST_D21_JOB_FINISHED)
                if cooldown > 0:
                    time.sleep(cooldown)
                try:
                    result = subprocess.run(command, capture_output=True, text=True, timeout=120)
                finally:
                    # Keep at least six seconds between completed D21 jobs.
                    LAST_D21_JOB_FINISHED = time.monotonic()
            output = (result.stdout + "\n" + result.stderr).strip()
            if result.returncode != 0 or "Done!" not in result.stdout:
                message = output[-1400:] or "The printer did not complete the print job."
                return self._json({"ok": False, "message": message}, status=502)
            self._json({"ok": True, "message": "Print sent to the D21."})
        except (subprocess.SubprocessError, OSError) as exc:
            return self._json({"ok": False, "message": f"Could not reach the D21 printer: {exc}"}, status=503)
        finally:
            if temp_path:
                try:
                    os.unlink(temp_path)
                except OSError:
                    pass

    def _json(self, value: object, status: int = 200) -> None:
        data = json.dumps(value).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args) -> None:
        # Keep kiosk logs readable while retaining useful errors.
        if args and str(args[1]) not in ("200", "304"):
            super().log_message(fmt, *args)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the local SnapBuddy photo booth.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: localhost only)")
    parser.add_argument("--port", type=int, default=8787, help="HTTP port (default: 8787)")
    args = parser.parse_args()
    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((args.host, args.port), SnapBuddyHandler)
    print(f"SnapBuddy for Raspberry Pi OS Lite running at http://{args.host}:{args.port}")
    print(f"Photo strips are saved to {PHOTO_DIR}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

