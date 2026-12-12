"""Build site/icons.svg: one <symbol id="i-NAME"> per icon in content/shared.json "icons", and one
per brand mark in "brand_icons".

The icons come from lucide-static (ISC licence) and the brand marks from simple-icons (CC0; each mark
stays its owner's trademark, used only to name the service a button opens), both dev dependencies:
`npm install`, then `python3 tools/build_icons.py`. The sprite is committed, so the site never calls a CDN.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules" / "lucide-static" / "icons"
BRANDS = ROOT / "node_modules" / "simple-icons" / "icons"
OUT = ROOT / "site" / "icons.svg"


def main():
    shared = json.loads((ROOT / "content" / "shared.json").read_text(encoding="utf-8"))
    names, brands = shared["icons"], shared.get("brand_icons", [])
    missing = [n for n in names if not (SOURCE / f"{n}.svg").is_file()]
    missing += [n for n in brands if not (BRANDS / f"{n}.svg").is_file()]
    if missing:
        sys.exit(f"not in lucide-static or simple-icons: {', '.join(missing)} (run npm install)")
    symbols = []
    for name in names:
        svg = (SOURCE / f"{name}.svg").read_text(encoding="utf-8")
        inner = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1)
        inner = re.sub(r"\s*\n\s*", "", inner)
        symbols.append(f'<symbol id="i-{name}" viewBox="0 0 24 24">{inner}</symbol>')
    for name in brands:
        svg = (BRANDS / f"{name}.svg").read_text(encoding="utf-8")
        path = re.search(r'<path d="([^"]+)"', svg).group(1)
        # a filled mark: the sprite's stroke is switched off on its own path
        symbols.append(f'<symbol id="i-{name}" viewBox="0 0 24 24"><path d="{path}" fill="currentColor" stroke="none"/></symbol>')
    OUT.write_text(
        "<!-- lucide-static icons, ISC licence (https://lucide.dev); brand marks from simple-icons, CC0 "
        "(https://simpleicons.org), each its owner's trademark. Built by tools/build_icons.py. -->\n"
        '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" '
        'stroke-linecap="round" stroke-linejoin="round">\n' + "\n".join(symbols) + "\n</svg>\n",
        encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}: {len(names)} icons, {len(brands)} brand marks, {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
