#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$HOME/snapbuddy-photobooth"
AUTOSTART_DIR="$HOME/.config/labwc"
AUTOSTART_FILE="$AUTOSTART_DIR/autostart"

if [[ "$(id -u)" -eq 0 ]]; then
  echo "Run this installer as your normal Raspberry Pi user, without sudo." >&2
  exit 1
fi
if [[ ! -f /etc/rpi-issue ]] || ! grep -qi "Raspberry Pi" /etc/rpi-issue; then
  echo "SnapBuddy's installer supports Raspberry Pi OS only." >&2
  exit 1
fi
source /etc/os-release
if [[ "${VERSION_CODENAME:-}" != "trixie" ]]; then
  echo "This installer targets Raspberry Pi OS Lite (Trixie). Found ${VERSION_CODENAME:-unknown}." >&2
  exit 1
fi
if ! dpkg-query -W -f='${Status}' rpicam-apps-lite 2>/dev/null | grep -q '^install ok installed$'; then
  echo "This installer expects a fresh Raspberry Pi OS Lite image (rpicam-apps-lite must be preinstalled)." >&2
  exit 1
fi
if ! command -v apt-get >/dev/null 2>&1; then
  echo "APT was not found. This installer requires Raspberry Pi OS Lite." >&2
  exit 1
fi

sudo apt-get update
sudo apt-get install -y \
  rpd-wayland-core rpd-theme rpd-preferences rpd-applications \
  rpicam-apps-lite python3-bleak python3-pil bluez curl

mkdir -p "$APP_DIR" "$HOME/Pictures/SnapBuddy" "$AUTOSTART_DIR"
if [[ "$(realpath "$SOURCE_DIR")" != "$(realpath "$APP_DIR")" ]]; then
  cp -a "$SOURCE_DIR/." "$APP_DIR/"
fi
chmod 0755 "$APP_DIR/start-kiosk.sh"
sudo systemctl enable --now bluetooth
sudo usermod -aG bluetooth "$USER"

touch "$AUTOSTART_FILE"
if ! grep -Fq "$APP_DIR/start-kiosk.sh" "$AUTOSTART_FILE"; then
  {
    printf '\n# SnapBuddy Pi OS Lite photobooth\n'
    printf '"%s/start-kiosk.sh" &\n' "$APP_DIR"
  } >> "$AUTOSTART_FILE"
fi

cat <<EOF

SnapBuddy is installed in: $APP_DIR
Photos are saved in: $HOME/Pictures/SnapBuddy
The D21 printer is enabled through Bluetooth.

One final Pi OS Lite setup step:
  sudo raspi-config
  Select System Options > Boot / Auto Login > Desktop Autologin.
  Finish, then reboot with: sudo reboot

SnapBuddy will open full-screen after the Pi desktop logs in.
EOF

