#!/usr/bin/env python3
"""Regenerate assets/icon.ico and build/icon.ico from assets/icon.png.

ICO files can embed PNG-compressed entries, so this writes a small
multi-resolution icon (16..256) without extra dependencies beyond Pillow.
Run: python3 scripts/make-windows-icon.py
"""
import io
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets" / "icon.png"
SIZES = [16, 24, 32, 48, 64, 128, 256]


def main() -> None:
    src = Image.open(SOURCE).convert("RGBA")
    pngs: list[bytes] = []
    for size in SIZES:
        buf = io.BytesIO()
        src.resize((size, size), Image.LANCZOS).save(buf, format="PNG")
        pngs.append(buf.getvalue())

    header = struct.pack("<HHH", 0, 1, len(SIZES))
    offset = len(header) + 16 * len(SIZES)
    entries = b""
    for size, data in zip(SIZES, pngs):
        wh = 0 if size == 256 else size  # 0 means 256 in ICO entries
        entries += struct.pack("<BBBBHHII", wh, wh, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    blob = header + entries + b"".join(pngs)

    for dest in (ROOT / "assets" / "icon.ico", ROOT / "build" / "icon.ico"):
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(blob)
        print(f"wrote {dest} ({len(blob)} bytes, sizes {SIZES})")


if __name__ == "__main__":
    main()
