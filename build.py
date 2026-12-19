#!/usr/bin/env python3
"""Build the Marea Playa Venao site: content/*.json + site/ -> dist/.

    python3 build.py [--out dist] [--site-url URL]

Python standard library only. Pages: / (Hebrew), /en/, /es/, each with a privacy, an accessibility
and a photograph-credits page, plus one 404 page, sitemap.xml and robots.txt. Links between pages
are relative, so the site works under any folder (GitHub Pages serves it at /studio-site/);
canonical, hreflang and share tags are absolute, from site_url.

The home page is a scroll-craft build (rhythmic cutlist, nine flow acts) on the scroll-craft engine
(site/sc, copied unchanged from the skill); its brief and score are in
scrollcraft/builds/marea-venao/BRIEF.md.
"""
import argparse
import html
import json
import pathlib
import re
import shutil
import sys
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent
CONTENT = ROOT / "content"
SITE = ROOT / "site"
PAGES = ("privacy", "accessibility", "credits")


class BuildError(Exception):
    pass


# ---------------------------------------------------------------- content

def read_json(path):
    try:
        return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise BuildError(f"{path}: {exc}") from exc


def key_paths(node, prefix=""):
    """Every key path in a content tree ("hero/h1", "book/times[2]"); keys starting with _ aside."""
    out = set()
    if isinstance(node, dict):
        for key, value in node.items():
            if key.startswith("_"):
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
    """{lang: [paths another language has and this one lacks]}, only for languages that lack any."""
    paths = {lang: key_paths(c) for lang, c in langs.items()}
    every = set().union(*paths.values())
    return {lang: sorted(every - own) for lang, own in paths.items() if every - own}


ALLOWED_TAGS = re.compile(r"</?(?:strong|span)(?: data-assumed)?>")


def check_inline_html(langs):
    """Fields ending in _html may hold <strong> and <span data-assumed> only."""
    problems = []

    def walk(node, path, lang):
        if isinstance(node, dict):
            for k, v in node.items():
                walk(v, f"{path}/{k}" if path else k, lang)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, f"{path}[{i}]", lang)
        elif isinstance(node, str) and path.endswith("_html"):
            rest = ALLOWED_TAGS.sub("", node)
            if "<" in rest or ">" in rest:
                problems.append(f"{lang}: {path} holds markup other than <strong> and <span data-assumed>")
    for lang, c in langs.items():
        walk(c, "", lang)
    return problems


def check(shared, langs):
    """Every reason the content cannot ship, as a list of lines (empty when it can)."""
    problems = [f"{l}: missing {', '.join(p)}" for l, p in missing_keys(langs).items()]
    problems += check_inline_html(langs)
    ride_ids = [r["id"] for r in shared["rides"]]
    for lang, c in langs.items():
        if sorted(c.get("rides", {}).get("items", {})) != sorted(ride_ids):
            problems.append(f"{lang}: rides/items must name exactly {', '.join(ride_ids)}")
        h1 = c.get("hero", {}).get("h1", "")
        if len(h1) > 40:
            problems.append(f"{lang}: hero/h1 is {len(h1)} characters (40 at most)")
        marks = c.get("hero", {}).get("marks", {})
        if sorted(marks) != ["banana", "tube", "wake"]:
            problems.append(f"{lang}: hero/marks must name exactly banana, tube, wake")
        for key, word in marks.items():
            if not word or word not in h1:
                problems.append(f"{lang}: hero/marks/{key} ({word!r}) is not in hero/h1")
        lead = re.sub(r"<[^>]+>", "", c.get("hero", {}).get("lead_html", ""))
        if len(lead) > 80:
            problems.append(f"{lang}: hero/lead is {len(lead)} characters (80 at most)")
    for key, ph in shared["photos"].items():
        if "file" in ph:
            for name in [ph["file"]] + [f for f, _ in ph["srcset"]]:
                if not (SITE / "img" / name).is_file():
                    problems.append(f"photo {key}: site/img/{name} is missing")
    for name in [f for files in HERO.values() for f, _ in files] + LANE_FILES:
        if not (SITE / "img" / name).is_file():
            problems.append(f"site/img/{name} is missing")
    if len(shared.get("lane", {}).get("riders", [])) != 6:
        problems.append("shared.json lane must place six riders")
    return problems


def load(content_dir=CONTENT):
    shared = read_json(pathlib.Path(content_dir) / "shared.json")
    langs = {lang: read_json(pathlib.Path(content_dir) / f"{lang}.json") for lang in shared["languages"]}
    problems = check(shared, langs)
    if problems:
        raise BuildError("content:\n  " + "\n  ".join(problems))
    return shared, langs


# ---------------------------------------------------------------- helpers

def esc(text):
    return html.escape(str(text), quote=True)


def lang_dir(shared, lang):
    """The folder a language's pages live in, relative to the site root ("" for the default)."""
    return "" if lang == shared["default"] else f"{lang}/"


def base_of(shared, lang):
    """From a language's folder back to the site root."""
    return "" if lang == shared["default"] else "../"


def page_file(page):
    return "index.html" if page == "index" else f"{page}.html"


def abs_url(shared, lang, page="index"):
    tail = "" if page == "index" else page_file(page)
    return shared["site_url"] + lang_dir(shared, lang) + tail


def rel_link(shared, from_lang, to_lang, page="index"):
    return base_of(shared, from_lang) + lang_dir(shared, to_lang) + page_file(page)


def whatsapp_link(shared, text=""):
    url = f"https://wa.me/{shared['whatsapp']}"
    return url + ("?text=" + urllib.parse.quote(text) if text else "")


def srcset_of(base, files):
    return ", ".join(f"{base}assets/img/{f} {w}w" for f, w in files)


def img_tag(shared, base, key, alt, sizes, *, extra=""):
    ph = shared["photos"][key]
    return (f'<img src="{base}assets/img/{ph["file"]}" srcset="{srcset_of(base, ph["srcset"])}" sizes="{sizes}" '
            f'width="{ph["w"]}" height="{ph["h"]}" alt="{esc(alt)}" loading="lazy" decoding="async" '
            f'style="object-position: {ph.get("pos", "50% 50%")}"{extra}>')


# Layered hero and speed-lane pictures, all cut from the credited photographs (see shared.json photos).
HERO = {
    "plate": [("v/venao-plate-800.webp", 800), ("v/venao-plate-1280.webp", 1280), ("v/venao-plate-1920.webp", 1920)],
    "land": [("v/venao-land-800.webp", 800), ("v/venao-land-1280.webp", 1280), ("v/venao-land-1920.webp", 1920)],
    "rider": [("v/rider-420.webp", 420), ("v/rider-754.webp", 754)],
    "spray": [("v/spray-600.webp", 600), ("v/spray-1082.webp", 1082)],
    "tube": [("v/tube-640.webp", 640), ("v/tube-1280.webp", 1280)],
    "banana": [("v/banana-ride-560.webp", 560), ("v/banana-ride-887.webp", 887)],
}
LANE_FILES = ["v/b-boat.webp", "v/b-hull.webp", "v/banana-cut-880.webp"] + [f"v/b-rider{i}.webp" for i in range(6)]
SCENE_SIZES = "max(100vw, 134vh)"


# ---------------------------------------------------------------- head

def head(shared, c, lang, page, title, description):
    a = base_of(shared, lang) + "assets/"
    alternates = "\n".join(
        f'<link rel="alternate" hreflang="{l}" href="{esc(abs_url(shared, l, page))}">' for l in shared["languages"])
    alternates += f'\n<link rel="alternate" hreflang="x-default" href="{esc(abs_url(shared, shared["default"], page))}">'
    fonts = ["karantina-700-latin.woff2", "rubik-latin.woff2"]
    if lang == "he":
        fonts = ["karantina-700-hebrew.woff2", "karantina-700-latin.woff2", "rubik-hebrew.woff2"]
    preload = "\n".join(f'<link rel="preload" href="{a}fonts/{f}" as="font" type="font/woff2" crossorigin>' for f in fonts)
    if page == "index":
        preload += (f'\n<link rel="preload" as="image" href="{a}img/v/venao-plate-1280.webp" '
                    f'imagesrcset="{srcset_of(base_of(shared, lang), HERO["plate"])}" imagesizes="{SCENE_SIZES}" fetchpriority="high">')
        engine = f'<link rel="stylesheet" href="{a}sc/scrollcraft.css">\n'
    else:
        engine = ""
    return f"""<!DOCTYPE html>
<html lang="{lang}" dir="{c['dir']}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="{shared['theme_color']}">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(abs_url(shared, lang, page))}">
{alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="{esc(shared['brand'])}">
<meta property="og:locale" content="{shared['locales'][lang]}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{esc(abs_url(shared, lang, page))}">
<meta property="og:image" content="{esc(shared['site_url'])}assets/share.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{esc(c['meta']['og_alt'])}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{a}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{a}apple-touch-icon.png">
{preload}
<link rel="stylesheet" href="{a}fonts/fonts.css">
{engine}<link rel="stylesheet" href="{a}venao.css">
<script>document.documentElement.classList.replace('no-js','js')</script>
</head>"""


PLAN_COMMENT = """<!-- scroll-craft build "marea-venao": grammar rhythmic cutlist, nine flow acts, no pin.
     Signature: the throttle (fixed tow lane; scroll speed is boat speed; past 32 knots the banana capsizes).
     Brief, score and feeling curve: scrollcraft/builds/marea-venao/BRIEF.md -->"""


# ---------------------------------------------------------------- bar and footer

def lang_links(shared, lang, page="index"):
    return "".join(
        f'<a href="{rel_link(shared, lang, l, page)}" hreflang="{l}" lang="{l}" aria-label="{esc(shared["language_names"][l])}">'
        f'<span class="l-long">{esc(shared["language_names"][l])}</span><span class="l-short">{l}</span></a>'
        for l in shared["languages"] if l != lang)


def ride_name(c, ride_id):
    return c["rides"]["items"][ride_id]["name"]


def ticker(shared, c):
    items = [f'<span>{esc(ride_name(c, r["id"]))} <b data-assumed>${r["price"]}</b></span>' for r in shared["rides"]]
    items += [f"<span>{esc(t)}</span>" for t in c["ticker_extra"]]
    run = '<i class="ticker__sep"></i>'.join(items) + '<i class="ticker__sep"></i>'
    return (f'<div class="bar__ticker" aria-hidden="true"><div class="ticker">'
            f'<div class="ticker__run">{run}</div><div class="ticker__run">{run}</div></div></div>')


def bar(shared, c, lang, *, home=True, page="index"):
    to = "" if home else rel_link(shared, lang, lang)
    return f"""<a class="skip" href="#top">{esc(c['meta']['skip'])}</a>
<header class="bar">
  <a class="bar__brand" href="{to or '#top'}"><span class="bar__mark">Marea</span><span class="bar__place">Playa Venao</span></a>
  {ticker(shared, c) if home else '<div class="bar__ticker bar__ticker--off"></div>'}
  <nav class="bar__lang" aria-label="{esc(c['meta']['language'])}">{lang_links(shared, lang, page)}</nav>
  <a class="btn btn--bar" href="{to}#book">{esc(c['action'])}</a>
</header>"""


def footer(shared, c, lang, *, home=True, page="index"):
    f = c["footer"]
    to = "" if home else rel_link(shared, lang, lang)
    langs = "".join(
        f'<li><a href="{rel_link(shared, lang, l, page)}" hreflang="{l}" lang="{l}">{esc(shared["language_names"][l])}</a></li>'
        for l in shared["languages"] if l != lang)
    return f"""<footer class="foot">
  <div class="wrap foot__grid">
    <div class="foot__brand"><a class="foot__mark" href="{to or '#top'}">Marea</a><p>{esc(f['lede'])}</p></div>
    <ul class="foot__links">
      <li><a href="{esc(whatsapp_link(shared))}">{esc(f['whatsapp'])}</a></li>
      <li><a href="mailto:{esc(shared['email'])}" dir="ltr">{esc(shared['email'])}</a></li>
      <li><a href="{esc(shared['map_url'])}">{esc(c['where']['area'])}</a></li>
    </ul>
    <ul class="foot__links" aria-label="{esc(c['meta']['language'])}">{langs}</ul>
  </div>
  <div class="wrap foot__legal">
    <span>&copy; {shared['year']} {esc(shared['brand'])}</span>
    <a href="privacy.html">{esc(f['privacy'])}</a>
    <a href="accessibility.html">{esc(f['accessibility'])}</a>
    <a href="credits.html">{esc(f['credits'])}</a>
  </div>
</footer>"""


# ---------------------------------------------------------------- the acts

def marked_h1(h):
    """The h1 with each ride's word wrapped, so the page can light the word of the ride on screen."""
    text = h["h1"]
    spans = sorted((text.index(word), key, word) for key, word in h["marks"].items())
    out, at = [], 0
    for start, key, word in spans:
        if start < at:
            continue
        out.append(esc(text[at:start]))
        out.append(f'<span class="hero__mark" data-ride="{key}">{esc(word)}</span>')
        at = start + len(word)
    out.append(esc(text[at:]))
    return "".join(out)


def hero(shared, c, lang):
    base = base_of(shared, lang)
    h = c["hero"]
    plate = (f'<img class="hero__plate" src="{base}assets/img/v/venao-plate-1280.webp" srcset="{srcset_of(base, HERO["plate"])}" '
             f'sizes="{SCENE_SIZES}" width="1920" height="1440" alt="{esc(h["plate_alt"])}" fetchpriority="high" decoding="async">')
    land = (f'<img class="hero__land" src="{base}assets/img/v/venao-land-1280.webp" srcset="{srcset_of(base, HERO["land"])}" '
            f'sizes="{SCENE_SIZES}" width="1920" height="677" alt="" fetchpriority="high" decoding="async">')
    rider = (f'<img class="hero__rider" src="{base}assets/img/v/rider-754.webp" srcset="{srcset_of(base, HERO["rider"])}" '
             f'sizes="(max-width: 860px) 50vw, 40vw" width="754" height="818" alt="{esc(h["rider_alt"])}" decoding="async">')
    spray = (f'<img class="hero__spray" src="{base}assets/img/v/spray-1082.webp" srcset="{srcset_of(base, HERO["spray"])}" '
             f'sizes="(max-width: 860px) 70vw, 56vw" width="1082" height="719" alt="" decoding="async">')
    tube = (f'<img class="hero__tube" src="{base}assets/img/v/tube-640.webp" srcset="{srcset_of(base, HERO["tube"])}" '
            f'sizes="(max-width: 860px) 64vw, 40vw" width="1280" height="925" alt="{esc(h["tube_alt"])}" decoding="async" fetchpriority="low">')
    banana = (f'<img class="hero__banana" src="{base}assets/img/v/banana-ride-887.webp" srcset="{srcset_of(base, HERO["banana"])}" '
              f'sizes="(max-width: 860px) 90vw, 52vw" width="887" height="272" alt="{esc(h["banana_alt"])}" decoding="async" fetchpriority="low">')
    return f"""<section class="act hero" id="hero" data-sc-act="flow" aria-labelledby="hero-h">
    <div class="hero__layer hero__layer--plate">{plate}</div>
    <div class="hero__layer hero__layer--word" aria-hidden="true"><span class="hero__word">{esc(shared['hero_word'])}</span></div>
    <div class="hero__layer hero__layer--land">{land}</div>
    <div class="hero__rig">
      <div class="ride-fig ride-fig--wake" data-ride="wake"><div class="hero__fly">{rider}{spray}</div></div>
      <div class="ride-fig ride-fig--tube" data-ride="tube"><div class="ride-fig__in">{tube}</div></div>
      <div class="ride-fig ride-fig--banana" data-ride="banana"><div class="ride-fig__in">{banana}</div></div>
    </div>
    <canvas class="hero__fx" aria-hidden="true"></canvas>
    <div class="hero__slab">
      <h1 id="hero-h">{marked_h1(h)}</h1>
      <p class="hero__lead">{h['lead_html']}</p>
      <a class="btn btn--cta" href="#book">{esc(c['action'])}</a>
    </div>
    <button class="hero__pause" type="button" data-state="playing" data-pause="{esc(h['pause'])}" data-play="{esc(h['play'])}" hidden>
      <span class="vh">{esc(h['pause'])}</span>
    </button>
  </section>"""


def pick(shared, c, lang):
    p = c["pick"]
    words = "".join(
        f'<li><a class="pick__word" href="#{key}">{esc(p["words"][key])}</a></li>' for key in ("banana", "tube", "wake"))
    return f"""<section class="act pick" id="rides" data-sc-act="flow" aria-labelledby="rides-h">
    <div class="wrap">
      <h2 id="rides-h" class="pick__h">{esc(p['h2'])}</h2>
      <ul class="pick__list" data-sc-in data-sc-stagger="110">{words}</ul>
    </div>
  </section>"""


def price_rows(shared, c, group):
    rows = []
    for r in (x for x in shared["rides"] if x["group"] == group):
        item = c["rides"]["items"][r["id"]]
        rows.append(f'<li><a class="price" href="#book" data-ride="{esc(item["name"])}">'
                    f'<span class="price__name">{esc(item["name"])}</span>'
                    f'<span class="price__desc">{esc(item["desc"])}</span>'
                    f'<span class="price__value" data-assumed>${r["price"]}</span></a></li>')
    return f'<ul class="prices">{"".join(rows)}</ul>'


def ride_act(shared, c, lang, key, *, reveal, reveal_at, anchor):
    base = base_of(shared, lang)
    t = c[key]
    group = "wake" if key == "wake" else key
    img = img_tag(shared, base, key, t["alt"], "100vw")
    figure_attrs = f' data-sc-reveal="{reveal}" data-sc-reveal-at="{reveal_at}"' if reveal else ""
    return f"""<section class="act ride ride--{key} ride--{anchor}" id="{key}" data-sc-act="flow" aria-labelledby="{key}-h">
    <figure class="ride__media"{figure_attrs}>{img}</figure>
    <div class="ride__copy" data-sc-in data-sc-stagger="80">
      <h2 id="{key}-h" class="ride__h">{esc(t['h2'])}</h2>
      <p class="ride__line">{esc(t['line'])}</p>
      {price_rows(shared, c, group)}
    </div>
  </section>"""


def wake_act(shared, c, lang):
    base = base_of(shared, lang)
    t = c["wake"]
    img = img_tag(shared, base, "wake", t["alt"], "(max-width: 860px) 100vw, 58vw")
    return f"""<section class="act wake" id="wake" data-sc-act="flow" aria-labelledby="wake-h">
    <div class="wake__grid">
      <figure class="wake__media">{img}</figure>
      <div class="wake__copy" data-sc-in data-sc-stagger="90">
        <h2 id="wake-h" class="ride__h">{esc(t['h2'])}</h2>
        <p class="ride__line">{esc(t['line'])}</p>
        {price_rows(shared, c, 'wake')}
      </div>
    </div>
  </section>"""


def wipe(shared, c, lang):
    base = base_of(shared, lang)
    w = c["wipe"]
    return f"""<section class="act wipe" id="wipe" data-sc-act="flow" aria-labelledby="wipe-h">
    <div class="wrap wipe__inner">
      <h2 id="wipe-h" class="wipe__h">{esc(w['h2'])}</h2>
      <p class="wipe__line" data-sc-in>{w['line_html']}</p>
      <img class="wipe__still" src="{base}assets/img/v/banana-cut-880.webp" width="880" height="260" alt="{esc(w['still_alt'])}" loading="lazy" decoding="async">
    </div>
  </section>"""


def calm(shared, c, lang):
    return f"""<section class="act calm" id="calm" data-sc-act="flow">
    <div class="wrap">
      <p class="calm__text" data-sc-cue="0.2" data-sc-kinetic="lines">{esc(c['calm']['text'])}</p>
    </div>
  </section>"""


def where(shared, c, lang):
    w = c["where"]
    rows = "".join(f"<div><dt>{esc(k)}</dt><dd>{v}</dd></div>" for k, v in w["rows"])
    return f"""<section class="act where" id="where" data-sc-act="flow" aria-labelledby="where-h">
    <div class="wrap where__grid">
      <h2 id="where-h" class="where__h">{esc(w['h2'])}</h2>
      <div class="where__body">
        <dl class="where__rows" data-sc-in data-sc-stagger="70">{rows}</dl>
        <a class="btn btn--ink" href="{esc(shared['map_url'])}">{esc(w['area'])}</a>
      </div>
    </div>
  </section>"""


def booking(shared, c, lang):
    b = c["book"]
    lab, err = b["labels"], b["errors"]
    ride_opts = "".join(
        f'<option value="{esc(ride_name(c, x["id"]))}">{esc(ride_name(c, x["id"]))} · ${x["price"]}</option>'
        for x in shared["rides"])
    time_opts = "".join(f'<option value="{esc(t)}">{esc(t)}</option>' for t in b["times"])
    rider_opts = "".join(f'<option value="{n}">{n}</option>' for n in range(1, 7))

    def field(name, control, cls=""):
        return (f'<div class="field{cls}"><label for="f-{name}">{esc(lab[name])}</label>{control}'
                f'<p class="field__error" id="f-{name}-err" hidden>{esc(err[name])}</p></div>')

    def select(name, options):
        return (f'<select id="f-{name}" name="{name}" required aria-describedby="f-{name}-err">'
                f'<option value="">{esc(b["choose"])}</option>{options}</select>')

    form = (
        f'<form class="form" id="booking" novalidate data-wa="{esc(shared["whatsapp"])}" '
        f'data-message="{esc(b["message"])}" data-opening="{esc(b["opening"])}" data-blocked="{esc(b["blocked"])}" '
        f'data-open="{esc(b["open"])}" data-fix="{esc(b["fix_many"])}" data-fix-one="{esc(b["fix_one"])}">'
        + field("ride", select("ride", ride_opts), " field--full")
        + field("day", '<input id="f-day" name="day" type="text" autocomplete="off" required aria-describedby="f-day-err">')
        + field("time", select("time", time_opts))
        + field("riders", select("riders", rider_opts))
        + field("name", '<input id="f-name" name="name" type="text" autocomplete="name" required aria-describedby="f-name-err">')
        + f'<div class="form__go"><button class="btn btn--ink btn--big" type="submit" disabled>{esc(b["button"])}</button>'
        + f'<p class="form__reply">{esc(b["reply"])}</p></div>'
        + '<p class="form__status" role="status" data-form-status></p>'
        + f'<noscript><p class="form__nojs">{esc(b["nojs"])} <a href="{esc(whatsapp_link(shared))}">{esc(b["open"])}</a></p></noscript>'
        + '</form>')
    return f"""<section class="act book" id="book" data-sc-act="flow" aria-labelledby="book-h">
    <div class="wrap book__grid">
      <div class="book__head">
        <h2 id="book-h" class="book__h">{esc(b['h2'])}</h2>
        <p class="book__side">{esc(b['side'])}</p>
      </div>
      {form}
    </div>
  </section>"""


def lane(shared, c, lang):
    """The throttle: a fixed tow lane. Decorative (aria-hidden); its numbers are the visitor's own scroll speed."""
    base = base_of(shared, lang)
    L = shared["lane"]
    w = c["wipe"]
    v = f"{base}assets/img/v/"
    bw, bh = L["banana"]["w"], L["banana"]["h"]
    boat_x = bw + L["rope"]
    rig_w = boat_x + L["boat"]["w"]
    rig_h = max(bh, L["boat"]["dy"] + L["boat"]["h"])
    hull = L["hull"]
    riders = "".join(
        f'<img class="rig__rider" src="{v}b-rider{i}.webp" alt="" width="{r["w"]}" height="{r["h"]}" '
        f'style="left:{r["x"]}px;top:{r["y"]}px">' for i, r in enumerate(L["riders"]))
    rope_y = hull["y"] + 22
    return f"""<div class="lane" aria-hidden="true" data-sc-verify-state="" data-rig-w="{rig_w}" data-rig-h="{rig_h}" data-waterline="{L['waterline']}">
  <div class="lane__sea"></div>
  <div class="rig" style="width:{rig_w}px;height:{rig_h}px">
    <svg class="rig__rope" width="{rig_w}" height="{rig_h}" viewBox="0 0 {rig_w} {rig_h}"><path d="M{bw - 6} {rope_y} Q{bw + L['rope'] // 2} {rope_y + 26} {boat_x + 14} {L['boat']['dy'] + 128}"/></svg>
    <img class="rig__boat" src="{v}b-boat.webp" alt="" width="{L['boat']['w']}" height="{L['boat']['h']}" style="left:{boat_x}px;top:{L['boat']['dy']}px">
    <div class="rig__banana" style="width:{bw}px;height:{bh}px">
      <img class="rig__hull" src="{v}b-hull.webp" alt="" width="{hull['w']}" height="{hull['h']}" style="left:{hull['x']}px;top:{hull['y']}px">
      {riders}
    </div>
  </div>
  <canvas class="lane__fx"></canvas>
  <div class="lane__read"><span class="lane__kn"><b>0</b><small>{esc(w['knots'])}</small></span><span class="lane__stat lane__stat--top">{esc(w['top'])} <b>0</b></span><span class="lane__stat lane__stat--wipe">{esc(w['wipeouts'])} <b>0</b></span></div>
</div>"""


def scripts(shared, lang, *, home=True):
    a = base_of(shared, lang) + "assets/"
    if not home:
        return ""
    return "\n".join([f'<script src="{a}sc/scrollcraft.js" defer></script>',
                      f'<script src="{a}venao.js" defer></script>',
                      f'<script src="{a}booking.js" defer></script>'])


def render_home(shared, c, lang):
    rtl = c["dir"] == "rtl"
    return "\n".join([
        head(shared, c, lang, "index", c["meta"]["title"], c["meta"]["description"]),
        '<body class="home">',
        PLAN_COMMENT,
        bar(shared, c, lang),
        '<main id="top">',
        "  " + hero(shared, c, lang),
        "  " + pick(shared, c, lang),
        "  " + ride_act(shared, c, lang, "banana", reveal="right" if rtl else "left", reveal_at="0.06 0.44", anchor="lead"),
        "  " + wipe(shared, c, lang),
        "  " + ride_act(shared, c, lang, "tube", reveal="iris", reveal_at="0.08 0.46", anchor="trail"),
        "  " + wake_act(shared, c, lang),
        "  " + calm(shared, c, lang),
        "  " + where(shared, c, lang),
        "  " + booking(shared, c, lang),
        "</main>",
        footer(shared, c, lang),
        lane(shared, c, lang),
        scripts(shared, lang),
        "</body>",
        "</html>",
        ""])


# ---------------------------------------------------------------- the small pages

def photo_alt(c, key):
    return {"venao": c["hero"]["plate_alt"], "rider": c["hero"]["rider_alt"], "banana": c["banana"]["alt"],
            "tube": c["tube"]["alt"], "wake": c["wake"]["alt"], "tubeair": c["hero"]["tube_alt"]}[key]


def render_text_page(shared, c, lang, page):
    p = c["pages"][page]
    if page == "credits":
        items = "".join(
            f'<li><p>{esc(photo_alt(c, key))}</p><p class="muted">{esc(p["by"])} {esc(ph["by"])} · '
            f'<a href="{esc(ph["licence_url"])}">{esc(ph["licence"])}</a> · '
            f'<a href="{esc(ph["page"])}">{esc(p["source"])}: Wikimedia Commons</a>'
            + (f' · {esc(p["adapted"])}' if ph.get("adapted") else "") + '</p></li>'
            for key, ph in shared["photos"].items())
        body = f'<p class="lead">{esc(p["intro"])}</p><ul class="credit-list">{items}</ul><p>{esc(p["fonts"])}</p>'
    else:
        body = "".join(f"<p>{esc(x)}</p>" for x in p["body"]) + f'<p class="muted">{esc(p["updated"])}</p>'
    return "\n".join([
        head(shared, c, lang, page, f"{p['title']} · {shared['brand']}", c["meta"]["description"]),
        '<body class="page-text">',
        bar(shared, c, lang, home=False, page=page),
        '<main id="top">',
        '  <section class="text-page" aria-labelledby="page-h"><div class="wrap text-page__body">',
        f'    <h1 id="page-h">{esc(p["title"])}</h1>',
        f'    {body}',
        f'    <p><a class="back" href="{rel_link(shared, lang, lang)}">{esc(c["pages"]["back"])}</a></p>',
        '  </div></section>',
        '</main>',
        footer(shared, c, lang, home=False, page=page),
        "</body>", "</html>", ""])


def render_404(shared, langs):
    """One page for every missing address at any depth: absolute links, its styles inline."""
    root = shared["site_url"]
    blocks = []
    for lang in shared["languages"]:
        c = langs[lang]
        nf = c["pages"]["notfound"]
        blocks.append(f'<section lang="{lang}" dir="{c["dir"]}"><h2>{esc(nf["title"])}</h2><p>{esc(nf["line"])}</p>'
                      f'<p><a href="{esc(abs_url(shared, lang))}">{esc(nf["home"])}</a></p></section>')
    d = langs[shared["default"]]
    return f"""<!DOCTYPE html>
<html lang="{shared['default']}" dir="{d['dir']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>404 · {esc(shared['brand'])}</title>
<link rel="icon" href="{esc(root)}assets/favicon.svg" type="image/svg+xml">
<style>
  @font-face {{ font-family: Karantina; font-weight: 700; font-display: swap; src: url("{esc(root)}assets/fonts/karantina-700-hebrew.woff2") format("woff2"); unicode-range: U+0590-05FF, U+FB1D-FB4F; }}
  @font-face {{ font-family: Karantina; font-weight: 700; font-display: swap; src: url("{esc(root)}assets/fonts/karantina-700-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }}
  @font-face {{ font-family: Rubik; font-weight: 300 800; font-display: swap; src: url("{esc(root)}assets/fonts/rubik-hebrew.woff2") format("woff2"); unicode-range: U+0590-05FF, U+FB1D-FB4F; }}
  @font-face {{ font-family: Rubik; font-weight: 300 800; font-display: swap; src: url("{esc(root)}assets/fonts/rubik-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }}
  body {{ margin: 0; min-height: 100svh; display: grid; place-items: center; background: #052c3f; color: #f7f3e8;
         font: 400 18px/1.55 Rubik, system-ui, -apple-system, "Segoe UI", Arial, sans-serif; }}
  main {{ width: min(100% - 48px, 720px); padding: 64px 0; display: grid; gap: 40px; }}
  .brand {{ font: 500 18px/1.4 Rubik, system-ui, sans-serif; letter-spacing: -0.01em; margin: 0; }}
  h2 {{ font: 700 44px/1 Karantina, Impact, "Arial Narrow", sans-serif; margin: 0 0 8px; }}
  p {{ margin: 0 0 8px; }}
  a {{ color: #ffd60a; text-underline-offset: 3px; display: inline-block; min-height: 44px; line-height: 44px; }}
  section + section {{ border-top: 1px solid #2b5970; padding-top: 32px; }}
</style>
</head>
<body>
<main>
<h1 class="brand">{esc(shared['brand'])}</h1>
{''.join(blocks)}
</main>
</body>
</html>
"""


def sitemap(shared):
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for page in ("index",) + PAGES:
        for lang in shared["languages"]:
            out.append(f"  <url><loc>{esc(abs_url(shared, lang, page))}</loc>")
            for l in shared["languages"]:
                out.append(f'    <xhtml:link rel="alternate" hreflang="{l}" href="{esc(abs_url(shared, l, page))}"/>')
            out.append("  </url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


def robots(shared):
    return f"User-agent: *\nAllow: /\n\nSitemap: {shared['site_url']}sitemap.xml\n"


# ---------------------------------------------------------------- write

MARKER = ".built-by-studio-site"


def safe_to_replace(out):
    """Only a folder this build made (or an empty or missing one) is ever wiped."""
    out = pathlib.Path(out).resolve()
    if out in (ROOT, pathlib.Path.home(), pathlib.Path("/")) or ROOT.is_relative_to(out):
        return False
    return not out.exists() or not any(out.iterdir()) or (out / MARKER).exists()


def build(out="dist", site_url=None):
    shared, langs = load()
    if site_url:
        shared["site_url"] = site_url if site_url.endswith("/") else site_url + "/"
    out = pathlib.Path(out)
    if not safe_to_replace(out):
        raise BuildError(f"{out} is not a folder this build made; not replacing it")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    (out / MARKER).write_text("made by build.py; safe to replace\n")
    shutil.copytree(SITE, out / "assets", ignore=shutil.ignore_patterns("meta.json"))
    written = []
    for lang in shared["languages"]:
        folder = out / lang_dir(shared, lang)
        folder.mkdir(parents=True, exist_ok=True)
        c = langs[lang]
        (folder / "index.html").write_text(render_home(shared, c, lang), encoding="utf-8")
        written.append(folder / "index.html")
        for page in PAGES:
            (folder / page_file(page)).write_text(render_text_page(shared, c, lang, page), encoding="utf-8")
            written.append(folder / page_file(page))
    (out / "404.html").write_text(render_404(shared, langs), encoding="utf-8")
    (out / "sitemap.xml").write_text(sitemap(shared), encoding="utf-8")
    (out / "robots.txt").write_text(robots(shared), encoding="utf-8")
    return written


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default="dist")
    ap.add_argument("--site-url", default=None)
    args = ap.parse_args(argv)
    try:
        written = build(args.out, args.site_url)
    except BuildError as exc:
        print(f"build failed: {exc}", file=sys.stderr)
        return 1
    print(f"built {len(written)} pages, a 404, sitemap.xml and robots.txt in {args.out}/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
