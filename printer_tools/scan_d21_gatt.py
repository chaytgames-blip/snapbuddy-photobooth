#!/usr/bin/env python3
"""Scan for a BLE printer and report its advertised and connected GATT layout.

This is a read-only discovery tool. It does not write to characteristics,
subscribe to notifications, or send print data.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path
from typing import Any

from bleak import BleakClient, BleakScanner


def normalize_address(value: str) -> str:
    return value.strip().replace("-", ":").lower()


def display_name(device: Any, advertisement: Any) -> str:
    return advertisement.local_name or device.name or "(unnamed BLE device)"


def describe_devices(found: dict[str, tuple[Any, Any]]) -> None:
    rows = sorted(found.values(), key=lambda pair: (display_name(*pair).casefold(), pair[0].address))
    if not rows:
        print("No BLE devices were found.")
        return
    print("\nNearby BLE devices:")
    for index, (device, advertisement) in enumerate(rows, start=1):
        services = ", ".join(advertisement.service_uuids) or "(no service UUIDs in advertisement)"
        print(f"  {index}. {display_name(device, advertisement)}")
        print(f"     Address: {device.address} | RSSI: {advertisement.rssi} dBm")
        print(f"     Advertised services: {services}")


def choose_device(
    found: dict[str, tuple[Any, Any]],
    target_name: str | None,
    target_address: str | None,
) -> tuple[Any, Any] | None:
    rows = list(found.values())
    if target_address:
        wanted = normalize_address(target_address)
        return next((pair for pair in rows if normalize_address(pair[0].address) == wanted), None)
    if target_name:
        wanted_name = target_name.casefold()
        candidates = [pair for pair in rows if wanted_name in display_name(*pair).casefold()]
    else:
        candidates = rows
    if len(candidates) == 1:
        return candidates[0]
    if not candidates:
        return None
    print(f"\nFound {len(candidates)} possible matches:")
    for index, (device, advertisement) in enumerate(candidates, start=1):
        print(f"  {index}. {display_name(device, advertisement)} — {device.address} ({advertisement.rssi} dBm)")
    try:
        answer = input("Choose the printer number to connect (or press Enter to cancel): ").strip()
    except (EOFError, KeyboardInterrupt):
        return None
    if not answer:
        return None
    try:
        choice = int(answer)
        return candidates[choice - 1] if 1 <= choice <= len(candidates) else None
    except ValueError:
        return None


def make_report(device: Any, advertisement: Any, services: Any) -> dict[str, Any]:
    service_rows: list[dict[str, Any]] = []
    print("\nGATT services and characteristics:")
    for service in sorted(services, key=lambda item: (item.uuid, item.handle)):
        service_row: dict[str, Any] = {
            "uuid": service.uuid,
            "handle": service.handle,
            "description": service.description,
            "characteristics": [],
        }
        print(f"\nSERVICE  {service.uuid}  (handle {service.handle})")
        if service.description:
            print(f"         {service.description}")
        characteristics = sorted(service.characteristics, key=lambda item: (item.handle, item.uuid))
        if not characteristics:
            print("  (no characteristics)")
        for characteristic in characteristics:
            properties = list(characteristic.properties)
            prop_set = {str(prop).lower() for prop in properties}
            row = {
                "uuid": characteristic.uuid,
                "handle": characteristic.handle,
                "description": characteristic.description,
                "properties": properties,
                "read": "read" in prop_set,
                "write": "write" in prop_set,
                "write_without_response": "write-without-response" in prop_set,
                "notify": "notify" in prop_set,
                "indicate": "indicate" in prop_set,
            }
            service_row["characteristics"].append(row)
            print(f"  CHARACTERISTIC  {characteristic.uuid}  (handle {characteristic.handle})")
            if characteristic.description:
                print(f"    Description: {characteristic.description}")
            print(
                "    Properties: " + (", ".join(properties) if properties else "(none reported)")
            )
            print(
                "    read={read}  write={write}  write-without-response={write_without_response}  "
                "notify={notify}  indicate={indicate}".format(**row)
            )
        service_rows.append(service_row)

    return {
        "device": {
            "name": display_name(device, advertisement),
            "address": device.address,
            "rssi_dbm": advertisement.rssi,
            "advertised_service_uuids": list(advertisement.service_uuids),
        },
        "gatt_services": service_rows,
    }


async def run(args: argparse.Namespace) -> int:
    print(f"Scanning nearby BLE devices for {args.scan_seconds:g} seconds…")
    found = await BleakScanner.discover(timeout=args.scan_seconds, return_adv=True)
    describe_devices(found)
    if args.list_only:
        return 0

    selected = choose_device(found, args.name, args.address)
    if selected is None:
        if args.address:
            target = args.address
        elif args.name:
            target = f'a device whose advertised/local name contains “{args.name}”'
        else:
            target = "a selected BLE device"
        print(f"\nCould not select {target}.", file=sys.stderr)
        print("Turn the printer on, keep it nearby, then retry. Use --list-only to inspect names and addresses.", file=sys.stderr)
        return 2

    device, advertisement = selected
    print(f"\nConnecting to {display_name(device, advertisement)} at {device.address}…")
    async with BleakClient(device, timeout=args.connect_timeout) as client:
        print(f"Connected: {client.is_connected}")
        report = make_report(device, advertisement, client.services)

    if args.json:
        output = Path(args.json).expanduser()
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(f"\nSaved machine-readable report to: {output.resolve()}")
    print("\nPaste the GATT service and characteristic section back into the SnapBuddy chat.")
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Find a nearby D21 BLE printer and list its GATT UUIDs and properties."
    )
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--name", default="D21", help="Substring to match in the device name (default: D21)")
    target.add_argument("--address", "--mac", help="BLE MAC address, such as AA:BB:CC:11:22:33")
    parser.add_argument("--scan-seconds", type=float, default=10, help="How long to scan (default: 10)")
    parser.add_argument("--connect-timeout", type=float, default=30, help="Connection timeout in seconds (default: 30)")
    parser.add_argument("--list-only", action="store_true", help="List nearby BLE devices without connecting")
    parser.add_argument("--json", default="d21-gatt-report.json", help="Write a JSON report here (default: d21-gatt-report.json)")
    args = parser.parse_args()
    if args.scan_seconds <= 0 or args.connect_timeout <= 0:
        parser.error("scan and connection timeouts must be positive")
    return args


def main() -> None:
    args = parse_args()
    try:
        raise SystemExit(asyncio.run(run(args)))
    except KeyboardInterrupt:
        raise SystemExit("\nScan cancelled.")
    except Exception as exc:
        print(f"Bluetooth scan failed: {exc}", file=sys.stderr)
        print("Check that Bluetooth is enabled and the printer is awake.", file=sys.stderr)
        raise SystemExit(1)


if __name__ == "__main__":
    main()

