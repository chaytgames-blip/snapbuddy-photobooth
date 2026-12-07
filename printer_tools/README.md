# D21 BLE printer tools on Raspberry Pi OS Lite

The installer adds the Debian Raspberry Pi OS packages `python3-bleak`, `python3-pil`, and `bluez`. Run the scanner and sender with the system `python3`; do not use `sudo pip` or install into system Python with pip.

The D21 used for development exposes service `FF00` and writable/notify characteristic `FF02`. The bundled LuckPrinter-style sender successfully printed a test raster on that printer. Keep the D21 on and nearby.

List nearby BLE devices or inspect services by name/address:

```sh
python3 printer_tools/scan_d21_gatt.py --list-only
python3 printer_tools/scan_d21_gatt.py --name D21
```

For a standalone test or image print:

```sh
python3 printer_tools/luckprinter_d21.py test --width 384
python3 printer_tools/luckprinter_d21.py image ~/Pictures/SnapBuddy/example.png --width 384 --dither
```

SnapBuddy's web app calls the same sender. It prints at 384 pixels wide and enforces a six-second cool-down after each completed print job before allowing another.

