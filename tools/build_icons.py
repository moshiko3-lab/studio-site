"""Build site/icons.svg: one <symbol id="i-NAME"> per icon in content/shared.json "icons".

The icons come from lucide-static (ISC licence), a dev dependency: `npm install`, then
`python3 tools/build_icons.py`. The sprite is committed, so the site never calls a CDN.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules" / "lucide-static" / "icons"
OUT = ROOT / "site" / "icons.svg"


def main():
    names = json.loads((ROOT / "content" / "shared.json").read_text(encoding="utf-8"))["icons"]
    missing = [n for n in names if not (SOURCE / f"{n}.svg").is_file()]
    if missing:
        sys.exit(f"not in lucide-static: {', '.join(missing)} (run npm install)")
    symbols = []
    for name in names:
        svg = (SOURCE / f"{name}.svg").read_text(encoding="utf-8")
        inner = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1)
        inner = re.sub(r"\s*\n\s*", "", inner)
        symbols.append(f'<symbol id="i-{name}" viewBox="0 0 24 24">{inner}</symbol>')
    OUT.write_text(
        "<!-- lucide-static icons, ISC licence (https://lucide.dev). Built by tools/build_icons.py. -->\n"
        '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" '
        'stroke-linecap="round" stroke-linejoin="round">\n' + "\n".join(symbols) + "\n</svg>\n",
        encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}: {len(names)} icons, {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
