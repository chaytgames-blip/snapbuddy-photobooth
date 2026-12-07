# D21 BLE printer tools

SnapBuddy uses the bundled LuckPrinter-style sender to render booth photos to a 384-pixel-wide, 1-bit raster and send them to the D21 over BLE. The printer is discovered by its advertised name. Keep it powered on and nearby.

The D21 used for development exposes the `FF00` service and writable/notify `FF02` characteristic. The sender printed a test image successfully on that device.

Install the dependencies from the repository root in a Python virtual environment:

```powershell
python -m pip install -r .\printer_tools\requirements.txt
```

The read-only GATT scanner can list nearby BLE devices or inspect services by name/address:

```powershell
python .\printer_tools\scan_d21_gatt.py --list-only
python .\printer_tools\scan_d21_gatt.py --name D21
```

For a standalone test print or image print:

```powershell
python .\printer_tools\luckprinter_d21.py test --width 384
python .\printer_tools\luckprinter_d21.py image path\to\photo.png --width 384 --dither
```

