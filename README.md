# SnapBuddy for Raspberry Pi OS Lite

SnapBuddy is a Pi-only photobooth targeting **Raspberry Pi OS Lite (32-bit, Trixie)** on Raspberry Pi 3. It uses the Pi's CSI camera through `rpicam-apps-lite`, Chromium in a Wayland kiosk, and the D21 thermal printer over Bluetooth Low Energy. It is not configured to run on Windows, macOS, or a general desktop Linux installation.

## Install on a fresh Pi OS Lite card

1. Use Raspberry Pi Imager to write **Raspberry Pi OS Lite (32-bit)** based on Trixie. Set the user, password, locale, Wi-Fi, and hostname in Imager before writing the card.
2. Boot the Pi with a display and keyboard connected. Sign in with the account you created. Connect the Arducam ribbon cable with the Pi powered off, and turn on the D21 printer.
3. Copy or clone this private repository onto the Pi, open a terminal in the `snapbuddy-photobooth` folder, and run:

```sh
chmod +x install-pi.sh
./install-pi.sh
```

The installer checks for Raspberry Pi OS Trixie and the Lite camera package that ships with a fresh Lite image, then adds the Wayland desktop and Raspberry Pi applications package (which includes Chromium), installs the Python BLE/image and Bluetooth packages, and configures the SnapBuddy kiosk autostart. Raspberry Pi OS Lite starts without a graphical desktop; these packages add the components SnapBuddy needs while keeping the base install Lite. Raspberry Pi documents the Lite-to-Wayland package path [here](https://www.raspberrypi.com/documentation/computers/os.html#convert-raspberry-pi-os-lite-into-raspberry-pi-os-desktop).

Enable automatic desktop login, then reboot:

```sh
sudo raspi-config
```

Choose **System Options → Boot / Auto Login → Desktop Autologin**, finish, and run `sudo reboot`. SnapBuddy opens full-screen after login at `http://127.0.0.1:8787`.

## Use the booth

- The live Arducam preview starts when the booth opens. The app captures preview frames through `rpicam-still`; no browser camera permission is needed.
- Hold **Enter** on a keyboard connected to the Pi to capture, save, and print a single-photo keepsake. Release Enter to stop. A print already in progress will finish.
- Printer jobs are serialized, with a six-second cool-down after each completed D21 job before the next can start.
- **Let’s take pics** creates a countdown photo strip. The result can be saved or sent to the D21.
- **Gallery**, **Looks & frames**, and **Studio setup** stay available from the on-screen controls.

Photos are stored locally in `~/Pictures/SnapBuddy`. The server listens only on loopback; the booth is intended to run on the Pi display and is not exposed to your network.

## Camera and printer notes

The camera path expects an Arducam CSI sensor supported by the Raspberry Pi camera stack. Raspberry Pi OS Lite includes the camera CLI package `rpicam-apps-lite`; check detection from the Pi terminal with:

```sh
rpicam-hello --list-cameras
```

The exact Arducam 5 MP board and sensor revision affects compatibility. The D21 sender uses its tested LuckPrinter-style raster protocol on GATT service `FF00`, characteristic `FF02`. Keep the printer powered on and nearby. Raspberry Pi OS's Lite camera package is documented [here](https://www.raspberrypi.com/documentation/accessories/camera-software.html#rpicam-apps).

## Manual operation

The installer creates `~/snapbuddy-photobooth/start-kiosk.sh` and a Labwc autostart entry. To start the app without rebooting, run that script from the Pi's graphical session. To stop the kiosk, press `Alt+F4` on the connected keyboard.

