"""The eight product palettes in site/products.css: readable, and never violet (taste-skill rule)."""
import math
import pathlib
import re
import unittest

CSS = (pathlib.Path(__file__).resolve().parents[2] / "site" / "products.css").read_text(encoding="utf-8")


def palettes():
    out = {}
    for pid, body in re.findall(r'\.pd\[data-palette="(p\d)"\]\s*\{([^}]*)\}', CSS):
        out[pid] = dict(re.findall(r"--pd-([a-z-]+):\s*(#[0-9a-f]{6})", body))
    return out


def channel(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hexcolour):
    return [int(hexcolour[i:i + 2], 16) for i in (1, 3, 5)]


def luminance(hexcolour):
    r, g, b = (channel(c) for c in rgb(hexcolour))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def oklch_hue(hexcolour):
    r, g, b = (channel(c) for c in rgb(hexcolour))
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (v ** (1 / 3) for v in (l, m, s))
    a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return math.degrees(math.atan2(bb, a)) % 360, math.hypot(a, bb)


class Palettes(unittest.TestCase):
    def test_there_are_eight(self):
        self.assertEqual(sorted(palettes()), [f"p{i}" for i in range(1, 9)])

    def test_text_is_readable(self):
        for pid, p in palettes().items():
            with self.subTest(pid):
                self.assertGreaterEqual(contrast(p["ink"], p["bg"]), 7, "ink on ground")
                self.assertGreaterEqual(contrast(p["ink"], p["surface"]), 7, "ink on surface")
                self.assertGreaterEqual(contrast(p["muted"], p["bg"]), 4.5, "muted on ground")
                self.assertGreaterEqual(contrast(p["muted"], p["surface"]), 4.5, "muted on surface")
                self.assertGreaterEqual(contrast(p["accent-ink"], p["accent"]), 4.5, "button label")
                self.assertGreaterEqual(contrast(p["accent"], p["bg"]), 3, "accent on ground")

    def test_no_violet_accent(self):
        for pid, p in palettes().items():
            hue, chroma = oklch_hue(p["accent"])
            with self.subTest(pid, hue=round(hue)):
                self.assertFalse(chroma > 0.03 and 270 <= hue <= 330)


if __name__ == "__main__":
    unittest.main()
