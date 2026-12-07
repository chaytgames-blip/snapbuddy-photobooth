# SnapBuddy Photobooth

SnapBuddy is a local-first photobooth with Clicky, the camera robot mascot. It has a live camera preview, a countdown photo-strip mode, themes and frames, a local gallery, and direct printing to the D21 thermal printer over Bluetooth Low Energy.

## Hold Enter to snap and print

Open the booth page and hold **Enter** while the Booth screen is active. SnapBuddy captures a single-photo keepsake, saves it in the local gallery, and sends it to the D21. Keep holding Enter for another photo; release it to stop. The live camera preview starts when the booth opens. The browser may ask you to allow camera access.

Printer jobs run one at a time. After each completed job the server enforces a six-second cool-down before starting another, including when Enter is held continuously. The current print already in progress finishes after Enter is released.

The regular **Let’s take pics** button still makes the configured one/three/four-photo strip with a countdown. Its result can be saved or sent to the D21 with **Print on D21**.

## Run on a Windows PC

Install Python 3.11 or newer. In PowerShell, from the project folder, create and activate a virtual environment, install the BLE and image libraries, and start the local app:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r .\printer_tools\requirements.txt
python .\server.py --host 127.0.0.1 --port 8787
```

Open <http://127.0.0.1:8787> in a browser. Connect a USB webcam or built-in PC camera, turn on the D21, and allow camera access when the browser asks. The server stays bound to the PC itself; images are saved under `Pictures\SnapBuddy` on that computer.

## Run on Raspberry Pi OS

Use a Raspberry Pi with a supported CSI camera or USB webcam. Install Python 3, Bluetooth and the camera stack for your Raspberry Pi OS, then install the Python packages above. Start `server.py` and open `http://127.0.0.1:8787` on the Pi. The D21 must be powered on and nearby. `rpicam-hello --list-cameras` can confirm that Raspberry Pi OS sees a CSI camera.

## D21 printer

The D21 was discovered with the `FF00` GATT service and the writable/notify `FF02` characteristic. The bundled LuckPrinter-style raster sender successfully printed a test image. Similar model names can use different firmware, so compatibility is based on this tested printer.

The app uses [printer_tools/luckprinter_d21.py](printer_tools/luckprinter_d21.py) to convert images to a 384-pixel-wide, one-bit monochrome raster and send them in BLE-sized chunks. `server.py` handles printer discovery and connections using Bleak. The six-second cool-down avoids immediately stacking thermal print jobs; the printer firmware may also manage its own thermal protection.

## Project files

- `index.html`, `app.css`, `app.js`, `mascot.svg`: photobooth interface and Clicky mascot.
- `server.py`: local web server, camera snapshot endpoint, photo storage and D21 print endpoint.
- `printer_tools/`: D21 sender, BLE GATT scanner and Python package requirements.
- `start-kiosk.sh`: optional Chromium kiosk launcher for a Raspberry Pi desktop.

Photos stay on the computer running the app. The server binds to loopback by default and does not provide a cloud upload feature.

