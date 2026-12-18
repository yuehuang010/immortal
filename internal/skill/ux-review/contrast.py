"""WCAG contrast between two pixels of a PNG, with no third-party modules.

    python3 -I contrast.py <image.png> <x>,<y> <x>,<y>
    python3 -I contrast.py <image.png> <x0>,<y0>,<x1>,<y1> <bgX>,<bgY>

The second form takes a box around some text and a background pixel, and uses
the pixel in the box that contrasts most with the background: the core of a
stroke, which is what the text's colour really is (edge pixels are blended).

Prints each pixel's hex and the contrast ratio, with the AA verdicts (4.5:1 body
text, 3:1 large text and control boundaries). Coordinates are in the file's own
pixels. Only the box around the two points is decoded (cropped with macOS
`sips` into a temporary file), so full-size snapshots are quick.
"""
import os
import struct
import subprocess
import sys
import tempfile
import zlib


def read_png(path):
    data = open(path, "rb").read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        sys.exit(f"{path}: not a PNG")
    pos, idat = 8, b""
    while pos < len(data):
        length, kind = struct.unpack(">I4s", data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + length]
        if kind == b"IHDR":
            width, height, depth, color, _, _, interlace = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        pos += 12 + length
    if depth not in (8, 16) or color not in (2, 6) or interlace:
        sys.exit(f"{path}: need 8/16-bit RGB/RGBA non-interlaced (depth {depth}, colour {color})")
    bpp = (3 if color == 2 else 4) * depth // 8
    raw, stride = zlib.decompress(idat), width * bpp
    rows, prev = [], bytearray(stride)
    for y in range(height):
        start = y * (stride + 1)
        kind, line = raw[start], bytearray(raw[start + 1:start + 1 + stride])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b, c = prev[i], prev[i - bpp] if i >= bpp else 0
            if kind == 1:
                line[i] = (line[i] + a) & 255
            elif kind == 2:
                line[i] = (line[i] + b) & 255
            elif kind == 3:
                line[i] = (line[i] + (a + b) // 2) & 255
            elif kind == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    return width, height, bpp, depth // 8, rows


def crop(path, x0, y0, w, h):
    """The w x h box at (x0, y0) of path, as a temporary PNG."""
    fd, out = tempfile.mkstemp(suffix=".png")
    os.close(fd)
    subprocess.run(["sips", "--cropOffset", str(y0), str(x0), "--cropToHeightWidth",
                    str(h), str(w), path, "--out", out], check=True, capture_output=True)
    return out


def luminance(rgb):
    def channel(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (channel(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    first = tuple(int(v) for v in sys.argv[2].split(","))
    bg = tuple(int(v) for v in sys.argv[3].split(","))
    box_mode = len(first) == 4
    corners = [first[:2], first[2:], bg] if box_mode else [first, bg]
    x0, y0 = min(p[0] for p in corners), min(p[1] for p in corners)
    w = max(p[0] for p in corners) - x0 + 1
    h = max(p[1] for p in corners) - y0 + 1
    box = crop(sys.argv[1], x0, y0, w, h)
    try:
        width, height, bpp, sample, rows = read_png(box)
    finally:
        os.remove(box)
    if (width, height) != (w, h) and x0 == 0:
        # sips can ignore a crop at x offset 0 and return the whole image.
        width, height, bpp, sample, rows = read_png(sys.argv[1])
        x0 = y0 = 0
        w, h = width, height
    if (width, height) != (w, h):
        sys.exit(f"a point is outside the image (crop came back {width}x{height})")
    def at(x, y):
        row, i = rows[y - y0], (x - x0) * bpp
        return tuple(row[i + c * sample] for c in range(3))  # high byte when 16-bit

    back = at(*bg)
    if box_mode:
        bx0, by0, bx1, by1 = first
        lb = luminance(back)
        fx, fy = max(((x, y) for y in range(by0, by1 + 1) for x in range(bx0, bx1 + 1)),
                     key=lambda p: abs(luminance(at(*p)) - lb))
        points = [(f"{fx},{fy}", at(fx, fy))]
    else:
        points = [(sys.argv[2], at(*first))]
    points.append((sys.argv[3], back))
    pixels = []
    for name, rgb in points:
        pixels.append(rgb)
        print(f"{name:>12}  #{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}")
    hi, lo = sorted((luminance(p) for p in pixels), reverse=True)
    ratio = (hi + 0.05) / (lo + 0.05)
    print(f"contrast {ratio:.2f}:1  body AA {'pass' if ratio >= 4.5 else 'FAIL'}"
          f"  large/UI AA {'pass' if ratio >= 3 else 'FAIL'}")


main()
