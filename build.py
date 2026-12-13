#!/usr/bin/env python3
"""Build the studio site: content/*.json + site/template.html -> dist/.

    python3 build.py [--out dist] [--functions-url URL] [--site-url URL]

Python standard library only. Pages: / (Hebrew), /en/, /es/, and an accessibility and a privacy
statement in each language. Internal links are relative to each page, so the site works under
any folder (GitHub Pages serves it at /studio-site/); canonical, hreflang and share tags are
absolute, from site_url. content.py reads the content; render.py writes the markup.
"""
import argparse
import pathlib
import re
import shutil
import sys

from content import (CONTENT, LIMIT_TOKENS, ROOT, RUNTIME_TOKENS, SITE, TEMPLATE_TOKENS, BuildError,  # noqa: F401
                     fill, filled, format_month, format_price, load_language, read_json)
from render import (PAGES, PHOTO_DIR, Products, esc, page_path, relative, render_page,  # noqa: F401
                    whatsapp_link)


# ---------------------------------------------------------------- checks

def key_paths(node, prefix=""):
    """Every key path in a content tree ("hero/h1", "faq/items[3]/q"), private keys and price overrides aside."""
    out = set()
    if isinstance(node, dict):
        for key, value in node.items():
            if key.startswith("_") or (not prefix and key == "prices"):
                continue
            path = f"{prefix}/{key}" if prefix else key
            out.add(path)
            out |= key_paths(value, path)
    elif isinstance(node, list):
        for i, value in enumerate(node):
            path = f"{prefix}[{i}]"
            out.add(path)
            out |= key_paths(value, path)
    return out


def missing_keys(langs):
    """{lang: [paths the other languages have and this one lacks]} for every language that lacks any."""
    paths = {lang: key_paths(c) for lang, c in langs.items()}
    every = set().union(*paths.values())
    return {lang: sorted(every - own) for lang, own in paths.items() if every - own}


PHOTO_FIELDS = ("subject", "by", "licence", "licence_url", "page", "source")
PHOTO_NAME = re.compile(r"[a-z][a-z0-9-]{0,31}")


def read_photos(content_dir, site_dir, shared, allow_missing_images):
    """content/photos.json: the business photographs, by icon name. Returns (photos on disk, warnings).

    A wrong entry stops the build. A file not made yet stops it too, unless the build is a local draft:
    then the photograph is left out, and its products show their icon.
    """
    path = pathlib.Path(content_dir) / "photos.json"
    if not path.is_file():
        return {}, []
    photos = read_json(path)["photos"]
    problems, absent = [], []
    for name, ph in photos.items():
        if not PHOTO_NAME.fullmatch(name) or name not in shared["icons"]:
            problems.append(f"{name}: not an icon name in content/shared.json")
            continue
        gaps = [k for k in PHOTO_FIELDS if not ph.get(k)]
        gaps += [f"subject.{lang}" for lang in shared["languages"] if not (ph.get("subject") or {}).get(lang)]
        gaps += [k for k in ("licence_url", "page") if ph.get(k) and not str(ph[k]).startswith("https://")]
        if gaps:
            problems.append(f"{name}: missing or wrong {', '.join(gaps)}")
        if any(not (pathlib.Path(site_dir) / PHOTO_DIR.removeprefix("assets/") / f"{name}-{w}.webp").is_file()
               for w in (360, 720)):
            absent.append(name)
    if problems:
        raise BuildError("content/photos.json:\n  " + "\n  ".join(problems))
    if absent and not allow_missing_images:
        raise BuildError(f"photographs missing in site/img/pv/: {', '.join(absent)} (360 and 720 wide, WebP)")
    warnings = [f"photographs missing in site/img/pv/: {', '.join(absent)} (allowed for a local draft build only)"] if absent else []
    return {k: v for k, v in photos.items() if k not in absent}, warnings


def sitemap(site_url, shared):
    urls = [site_url + page_path(lang, page, shared["default_language"])
            for page in PAGES for lang in shared["languages"]]
    body = "".join(f"  <url><loc>{esc(u)}</loc></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n'


def robots(site_url):
    return f"User-agent: *\nAllow: /\nSitemap: {site_url}sitemap.xml\n"


def safe_to_replace(out):
    """Only a build folder is wiped: never the project, a parent of it, or a git checkout."""
    out = out.resolve()
    return not (out == ROOT or out in ROOT.parents or (out / ".git").exists())


def build(out, content_dir=CONTENT, site_dir=SITE, functions_url=None, site_url=None, allow_missing_images=False):
    """Write the site to `out`. Returns the warnings; raises BuildError with what to fix."""
    out, content_dir, site_dir = pathlib.Path(out), pathlib.Path(content_dir), pathlib.Path(site_dir)
    shared = read_json(content_dir / "shared.json")
    langs = {lang: load_language(lang, content_dir) for lang in shared["languages"]}

    gaps = missing_keys(langs)
    if gaps:
        lines = [f"{lang}: {path}" for lang, paths in gaps.items() for path in paths]
        raise BuildError("missing content keys:\n  " + "\n  ".join(lines))
    basic_all = {lang: c["preview_basic"] for lang, c in langs.items()}
    for c in langs.values():
        c["_basic_all"] = basic_all

    warnings = []
    missing = [w["image"] for w in shared["work"] if not (site_dir / w["image"]).is_file()]
    if missing:
        message = "portfolio images missing in site/: " + ", ".join(missing)
        if not allow_missing_images:
            raise BuildError(message + " (make them with tools/shoot_portfolio.mjs)")
        warnings.append(message + " (allowed for a local draft build only)")
    if shared.get("whatsapp_is_demo"):
        warnings.append(f"the WhatsApp number {shared['whatsapp']} is a demo number: put the owner's number in content/shared.json")
    if shared.get("email_is_demo"):
        warnings.append(f"the email {shared['email']} is a demo address: put the owner's address in content/shared.json")

    site_url = site_url or shared["site_url"]
    if not site_url.endswith("/"):
        site_url += "/"
    functions_url = (functions_url if functions_url is not None else shared.get("functions_url", "")).rstrip("/")
    if not functions_url:
        warnings.append("no functions URL: the preview runs in basic mode and the form opens WhatsApp")

    photos, photo_warnings = read_photos(content_dir, site_dir, shared, allow_missing_images)
    warnings += photo_warnings

    template = (site_dir / "template.html").read_text(encoding="utf-8")
    products = Products(site_dir, photos)
    pages = [render_page(template, langs[lang], page, site_url, functions_url, products)
             for lang in shared["languages"] for page in PAGES]

    if out.exists():
        if not safe_to_replace(out):
            raise BuildError(f"will not replace {out}: it is the project or a git checkout")
        shutil.rmtree(out)
    shutil.copytree(site_dir, out / "assets", ignore=shutil.ignore_patterns("template.html", "products", ".DS_Store"))
    for path, text in pages:
        target = out / path / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    (out / "sitemap.xml").write_text(sitemap(site_url, shared), encoding="utf-8")
    (out / "robots.txt").write_text(robots(site_url), encoding="utf-8")
    return warnings


def main(argv=None):
    ap = argparse.ArgumentParser(description="Build the studio site into dist/.")
    ap.add_argument("--out", default=str(ROOT / "dist"))
    ap.add_argument("--functions-url", default=None, help="the Supabase functions URL (default: content/shared.json)")
    ap.add_argument("--site-url", default=None, help="the public address, for canonical and share tags")
    ap.add_argument("--allow-missing-images", action="store_true", help="local draft builds only: no portfolio screenshots yet")
    ap.add_argument("--content", default=str(CONTENT), help=argparse.SUPPRESS)
    ap.add_argument("--site", default=str(SITE), help=argparse.SUPPRESS)
    a = ap.parse_args(argv)
    try:
        warnings = build(a.out, content_dir=a.content, site_dir=a.site, functions_url=a.functions_url,
                         site_url=a.site_url, allow_missing_images=a.allow_missing_images)
    except BuildError as error:
        print(f"build failed: {error}", file=sys.stderr)
        return 1
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    print(f"built {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
