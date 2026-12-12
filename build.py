#!/usr/bin/env python3
"""Build the studio site: content/*.json + site/template.html -> dist/.

    python3 build.py [--out dist] [--functions-url URL] [--site-url URL]

Python standard library only. Pages: / (Hebrew), /en/, /es/, and an accessibility and a privacy
statement in each language. Internal links are relative to each page, so the site works under
any folder (GitHub Pages serves it at /studio-site/); canonical, hreflang and share tags are
absolute, from site_url.
"""
import argparse
import datetime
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

# Tokens the browser fills in (wizard, counters, labels); the build leaves them as they are.
RUNTIME_TOKENS = {"count", "name", "service", "business", "description", "when", "prompt", "contact", "message"}
# Slots the build fills per item (a service card's own price).
TEMPLATE_TOKENS = {"price"}

MONTHS = {
    "he": ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"],
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
           "November", "December"],
    "es": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
           "noviembre", "diciembre"],
}
MONTH_FORMAT = {"he": "{month} {year}", "en": "{month} {year}", "es": "{month} de {year}"}

LIMIT_TOKENS = {
    "preview_min": "preview_min_chars",
    "preview_max": "preview_max_chars",
    "previews_per_hour": "previews_per_hour",
    "lead_name_min": "lead_name_min",
    "lead_name_max": "lead_name_max",
    "lead_message_max": "lead_message_max",
    "leads_per_hour": "leads_per_hour",
}

TOKEN = re.compile(r"\{([a-z_]+)(?::([a-z0-9_]+))?\}")


def read_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def format_price(amount):
    """490 -> "$490", 1200 -> "$1,200" (dollars in every language)."""
    return "${:,}".format(int(amount))


def load_language(lang, content_dir=CONTENT):
    """The language's content, with the shared data and its prices attached."""
    content_dir = pathlib.Path(content_dir)
    shared = read_json(content_dir / "shared.json")
    data = read_json(content_dir / f"{lang}.json")
    prices = dict(shared.get("prices", {}))
    prices.update(data.get("prices", {}))
    data["_lang"] = lang
    data["_shared"] = shared
    data["_prices"] = prices
    return data


def format_month(value, lang):
    """"2026-12" -> "December 2026" in the page's language."""
    year, month = value.split("-")[:2]
    return MONTH_FORMAT[lang].format(month=MONTHS[lang][int(month) - 1], year=year)


def fill(text, c):
    """Replace the build tokens in one string; runtime tokens stay for the browser."""
    shared, lang = c["_shared"], c["_lang"]

    def one(m):
        name, arg = m.group(1), m.group(2)
        if arg is None and (name in RUNTIME_TOKENS or name in TEMPLATE_TOKENS):
            return m.group(0)
        if name == "price" and arg:
            if arg not in c["_prices"]:
                raise ValueError(f"no price for {arg!r} in {text!r}")
            return format_price(c["_prices"][arg])
        if name == "days" and arg:
            items = c.get("services", {}).get("items", {})
            if arg not in items:
                raise ValueError(f"no delivery time for {arg!r} in {text!r}")
            return items[arg]["delivery"]
        if arg is None:
            if name == "brand":
                return shared["brand"]
            if name == "year":
                return str(datetime.date.today().year)
            if name in LIMIT_TOKENS:
                return str(shared["limits"][LIMIT_TOKENS[name]])
            if name in ("leads_months", "previews_days"):
                return str(shared["retention"][name])
            if name in ("accessibility_checked", "privacy_updated"):
                return format_month(shared[name], lang)
        raise ValueError(f"unknown token {m.group(0)!r} in {text!r}")

    return TOKEN.sub(one, text)


# ---------------------------------------------------------------- checks

class BuildError(Exception):
    """The build stops; the message says what to fix."""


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


# ---------------------------------------------------------------- addresses

PAGES = ("home", "accessibility", "privacy")


def page_path(lang, page, default):
    """The page's folder under the site root: "", "en/", "accessibility/", "es/privacy/"."""
    prefix = "" if lang == default else f"{lang}/"
    return prefix if page == "home" else f"{prefix}{page}/"


def relative(from_path, to_path):
    """A link from one page folder to another, relative: "./", "../", "../es/"."""
    if from_path == to_path:
        return "./"
    up = "../" * from_path.count("/")
    return (up + to_path) or "./"


def whatsapp_link(number, text):
    return f"https://wa.me/{number}?text={urllib.parse.quote(text)}"


# ---------------------------------------------------------------- markup helpers

def esc(value):
    return html.escape(str(value), quote=True)


class Page:
    """One page being rendered: its language content, its folder and the helpers that need them."""

    def __init__(self, c, page, site_url):
        self.c, self.page = c, page
        self.shared = c["_shared"]
        self.lang = c["_lang"]
        self.default = self.shared["default_language"]
        self.path = page_path(self.lang, page, self.default)
        self.base = "../" * self.path.count("/")
        self.site_url = site_url

    def t(self, text):
        """Fill the build tokens, then escape for HTML."""
        return esc(fill(text, self.c))

    def url(self, lang=None, page=None):
        return self.site_url + page_path(lang or self.lang, page or self.page, self.default)

    def link(self, lang=None, page=None):
        return relative(self.path, page_path(lang or self.lang, page or self.page, self.default))

    def home_anchor(self, anchor):
        return f"#{anchor}" if self.page == "home" else f"{self.link(page='home')}#{anchor}"

    def wa(self):
        return whatsapp_link(self.shared["whatsapp"], fill(self.c["wa"]["generic"], self.c))

    def price(self, key):
        return format_price(self.c["_prices"][key])



# ---------------------------------------------------------------- shell: nav and footer

def render_lang_switch(p):
    names = p.shared["language_names"]
    items = []
    for lang in p.shared["languages"]:
        current = ' aria-current="true"' if lang == p.lang else ""
        items.append(f'<a href="{p.link(lang=lang)}" hreflang="{lang}" lang="{lang}"{current}>{esc(names[lang])}</a>')
    return f'<nav class="lang-switch" aria-label="{p.t(p.c["a11y"]["lang_switch"])}">' + " · ".join(items) + "</nav>"


def render_nav(p):
    n = p.c["nav"]
    links = "".join(
        f'<li><a href="{p.home_anchor(anchor)}">{p.t(n[key])}</a></li>'
        for key, anchor in (("how", "how"), ("services", "services"), ("work", "work"), ("preview", "preview"),
                            ("faq", "faq"), ("order", "order")))
    return (
        '<header class="nav">\n'
        f'<a class="nav__logo" href="{p.link(page="home")}" aria-label="{p.t(p.c["a11y"]["home"])}">{esc(p.shared["brand"])}</a>\n'
        f'<ul class="nav__links">{links}</ul>\n'
        f'{render_lang_switch(p)}\n'
        f'<a class="btn btn--primary" href="{esc(p.wa())}">{p.t(n["cta"])}</a>\n'
        '</header>')


def render_footer(p):
    f = p.c["footer"]
    close = ""
    if p.page == "home":
        cl = p.c["close"]
        close = (
            '<section class="close" aria-labelledby="close-h">\n'
            f'<h2 id="close-h">{p.t(cl["h2"])}</h2>\n<p>{p.t(cl["lead"])}</p>\n'
            f'<a class="btn btn--primary" href="{esc(p.wa())}">{p.t(p.c["nav"]["cta"])}</a>\n'
            '</section>\n')
    return (
        '<footer class="closing">\n' + close +
        f'<p class="footer__brand">{esc(p.shared["brand"])}</p>\n'
        f'<p>{p.t(f["line"])}</p>\n'
        f'<nav aria-label="{p.t(f["nav_label"])}"><ul>'
        f'<li><a href="mailto:{esc(p.shared["email"])}">{p.t(f["email"])}</a></li>'
        f'<li><a href="{p.link(page="accessibility")}">{p.t(f["accessibility"])}</a></li>'
        f'<li><a href="{p.link(page="privacy")}">{p.t(f["privacy"])}</a></li>'
        '</ul></nav>\n'
        f'{render_lang_switch(p)}\n'
        f'<p class="footer__legal">{p.t(f["rights"])}</p>\n'
        '</footer>')


# ---------------------------------------------------------------- home sections

def section(sid, h2, body, p, attrs=""):
    return (f'<section id="{sid}" aria-labelledby="{sid}-h"{attrs}>\n<div class="wrap">\n'
            f'<h2 id="{sid}-h">{p.t(h2)}</h2>\n{body}\n</div>\n</section>')


def render_hero(p):
    h = p.c["hero"]
    return (
        '<section class="hero" data-enter aria-labelledby="hero-h">\n<div class="wrap">\n'
        f'<p class="hero__fact">{p.t(h["fact"])}</p>\n'
        f'<h1 id="hero-h">{p.t(h["h1"])}</h1>\n'
        f'<p class="lead">{p.t(h["sub"])}</p>\n'
        '<div class="hero__actions">'
        f'<a class="btn btn--primary" href="{esc(p.wa())}">{p.t(p.c["nav"]["cta"])}</a>'
        f'<a class="btn" href="#preview">{p.t(h["cta_secondary"])}</a>'
        '</div>\n'
        f'<p class="sr-only">{p.t(h["sr_cycle"])}</p>\n'
        '</div>\n</section>')


def render_how(p):
    w = p.c["how"]
    steps = "".join(f"<li>{p.t(s)}</li>" for s in w["steps"])
    body = (f'<ol class="steps">{steps}</ol>\n<p>{p.t(w["close"])}</p>\n'
            f'<a class="btn" href="#order">{p.t(w["screen"]["action"])}</a>')
    return section("how", w["h2"], body, p)


def render_services(p):
    s = p.c["services"]
    cards = []
    for key in p.shared["services_order"]:
        item = s["items"][key]
        price = p.t(s["from"]).replace("{price}", esc(p.price(key)))
        if key == "bot":
            price += " " + p.t(s["monthly"])
        cards.append(
            '<li class="card">'
            f'<h3>{p.t(item["name"])}</h3>'
            f'<p>{p.t(item["includes"])}</p>'
            f'<p class="card__delivery"><span class="sr-only">{p.t(s["delivery_label"])}: </span>{p.t(item["delivery"])}</p>'
            f'<p class="card__price">{price}</p>'
            '</li>')
    body = f'<p class="lead">{p.t(s["lead"])}</p>\n<ul class="cards">{"".join(cards)}</ul>'
    return section("services", s["h2"], body, p)


def render_statement(p):
    st = p.c["statement"]
    return section("statement", st["h2"], f'<p class="lead">{p.t(st["lead"])}</p>', p)


def render_work(p):
    w = p.c["work"]
    items = []
    for entry in p.shared["work"]:
        text = w["items"][entry["id"]]
        title = p.t(text["title"])
        if entry["url"]:
            title = f'<a href="{esc(entry["url"])}" target="_blank" rel="noopener">{title}<span class="sr-only"> ({p.t(p.c["a11y"]["new_window"])})</span></a>'
        items.append(
            f'<li class="work__item work__item--{esc(entry["frame"])}">'
            f'<img src="{p.base}assets/{esc(entry["image"])}" alt="{p.t(text["alt"])}" loading="lazy" decoding="async">'
            f'<h3>{title}</h3><p>{p.t(text["text"])}</p></li>')
    body = f'<p class="lead">{p.t(w["lead"])}</p>\n<ul class="work">{"".join(items)}</ul>'
    return section("work", w["h2"], body, p)


def render_preview(p):
    v = p.c["preview"]
    limits = p.shared["limits"]
    ideas = "".join(f'<li><button type="button" class="chip">{p.t(i)}</button></li>' for i in v["ideas"])
    counter = p.t(v["counter"]).replace("{count}", "0")
    body = (
        f'<p class="lead">{p.t(v["lead"])}</p>\n'
        '<form class="preview" data-preview hidden>\n'
        f'<label for="preview-text">{p.t(v["label"])}</label>\n'
        f'<textarea id="preview-text" name="text" maxlength="{limits["preview_max_chars"]}" '
        f'minlength="{limits["preview_min_chars"]}" placeholder="{p.t(v["placeholder"])}" required></textarea>\n'
        f'<p class="preview__count" aria-live="off">{counter}</p>\n'
        f'<ul class="chips" aria-label="{p.t(v["ideas_label"])}">{ideas}</ul>\n'
        f'<button type="submit" class="btn btn--primary">{p.t(v["submit"])}</button>\n'
        '</form>\n'
        f'<div class="preview__result" aria-live="polite" aria-label="{p.t(v["result_label"])}"></div>\n'
        f'<p class="preview__nojs" data-nojs>{p.t(v["nojs"])} '
        f'<a href="{esc(p.wa())}">{p.t(p.c["nav"]["cta"])}</a></p>')
    return section("preview", v["h2"], body, p)


def render_process(p):
    pr = p.c["process"]
    steps = "".join(f'<li><h3>{p.t(s["title"])}</h3><p>{p.t(s["text"])}</p></li>' for s in pr["steps"])
    return section("process", pr["h2"], f'<ol class="process">{steps}</ol>', p)


def render_faq(p):
    q = p.c["faq"]
    items = "".join(f'<details><summary>{p.t(i["q"])}</summary><p>{p.t(i["a"])}</p></details>' for i in q["items"])
    return section("faq", q["h2"], items, p)


def render_order(p):
    o = p.c["order"]
    wz, fm = o["wizard"], o["form"]
    limits = p.shared["limits"]
    names = p.c["services"]["items"]
    radios = "".join(
        f'<label><input type="radio" name="service" value="{esc(k)}"> {p.t(names[k]["name"])}</label>'
        for k in p.shared["services_order"])
    radios += f'<label><input type="radio" name="service" value="other"> {p.t(wz["other"])}</label>'
    when = "".join(f'<label><input type="radio" name="when" value="{esc(k)}"> {p.t(v)}</label>'
                   for k, v in wz["when"].items())
    options = "".join(f'<option value="{esc(k)}">{p.t(names[k]["name"])}</option>' for k in p.shared["services_order"])
    body = (
        f'<p class="lead">{p.t(o["lead"])}</p>\n'
        f'<form class="wizard" data-wizard aria-label="{p.t(wz["label"])}">\n'
        f'<fieldset><legend>{p.t(wz["service_legend"])}</legend>{radios}</fieldset>\n'
        f'<label for="wz-business">{p.t(wz["business_label"])}</label><input id="wz-business" name="business" autocomplete="organization">\n'
        f'<label for="wz-description">{p.t(wz["description_label"])}</label><textarea id="wz-description" name="description"></textarea>\n'
        f'<fieldset><legend>{p.t(wz["when_legend"])}</legend>{when}</fieldset>\n'
        f'<button type="submit" class="btn">{p.t(wz["send"])}</button>\n'
        f'<p class="hint">{p.t(wz["hint"])}</p>\n'
        '</form>\n'
        f'<form class="lead-form" data-lead novalidate>\n<h3>{p.t(fm["h3"])}</h3>\n<p>{p.t(fm["lead"])}</p>\n'
        f'<label for="lf-name">{p.t(fm["name_label"])}</label><input id="lf-name" name="name" autocomplete="name" '
        f'minlength="{limits["lead_name_min"]}" maxlength="{limits["lead_name_max"]}" required>\n'
        f'<label for="lf-contact">{p.t(fm["contact_label"])}</label><input id="lf-contact" name="contact" autocomplete="email" required>\n'
        f'<label for="lf-service">{p.t(fm["service_label"])}</label><select id="lf-service" name="service" required>'
        f'<option value="">{p.t(fm["service_choose"])}</option>{options}</select>\n'
        f'<label for="lf-message">{p.t(fm["message_label"])}</label><textarea id="lf-message" name="message" maxlength="{limits["lead_message_max"]}"></textarea>\n'
        f'<p class="hint">{p.t(fm["message_hint"])}</p>\n'
        f'<div class="hp" aria-hidden="true"><label for="lf-website">{p.t(fm["honeypot_label"])}</label>'
        '<input id="lf-website" name="website" tabindex="-1" autocomplete="off"></div>\n'
        f'<button type="submit" class="btn">{p.t(fm["submit"])}</button>\n'
        f'<p class="hint">{p.t(fm["privacy"])} <a href="{p.link(page="privacy")}">{p.t(fm["privacy_link"])}</a></p>\n'
        '</form>')
    return section("order", o["h2"], body, p)


HOME_SECTIONS = (render_hero, render_how, render_services, render_statement, render_work, render_preview,
                 render_process, render_faq, render_order)


def render_statement_page(p):
    page = p.c["pages"][p.page]
    parts = [f'<article class="statement-page"><div class="wrap">\n<h1>{p.t(page["h1"])}</h1>']
    for sec in page["sections"]:
        parts.append(f'<h2>{p.t(sec["h2"])}</h2>')
        parts += [f"<p>{p.t(b)}</p>" for b in sec.get("body", [])]
        if sec.get("list"):
            parts.append("<ul>" + "".join(f"<li>{p.t(li)}</li>" for li in sec["list"]) + "</ul>")
    parts.append(f'<p><a href="{p.link(page="home")}">{p.t(p.c["pages"]["back"])}</a></p>\n</div></article>')
    return "\n".join(parts)


# ---------------------------------------------------------------- head: alternates, structured data, page data

def render_alternates(p):
    out = [f'<link rel="alternate" hreflang="{lang}" href="{esc(p.url(lang=lang))}">' for lang in p.shared["languages"]]
    out.append(f'<link rel="alternate" hreflang="x-default" href="{esc(p.url(lang=p.default))}">')
    return "\n".join(out)


def script_json(data):
    """JSON safe inside a <script> element."""
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def structured_data(p):
    c, shared = p.c, p.shared
    offers = [{
        "@type": "Offer",
        "itemOffered": {"@type": "Service", "name": fill(c["services"]["items"][key]["name"], c)},
        "priceSpecification": {"@type": "PriceSpecification", "minPrice": c["_prices"][key], "priceCurrency": "USD"},
    } for key in shared["services_order"]]
    data = {
        "@context": "https://schema.org",
        "@type": "ProfessionalService",
        "name": shared["brand"],
        "url": p.url(page="home"),
        "description": fill(c["meta"]["description"], c),
        "inLanguage": p.lang,
        "availableLanguage": shared["languages"],
        "image": f"{p.site_url}assets/og-{p.lang}.png",
        "makesOffer": offers,
    }
    return f'<script type="application/ld+json">{script_json(data)}</script>'


def filled(node, c):
    """A content subtree with every build token filled (runtime tokens stay)."""
    if isinstance(node, dict):
        return {k: filled(v, c) for k, v in node.items() if not k.startswith("_")}
    if isinstance(node, list):
        return [filled(v, c) for v in node]
    if isinstance(node, str):
        return fill(node, c)
    return node


def page_data(p, functions_url):
    """What the page's scripts read: texts, limits, demo products, the WhatsApp number."""
    c, shared = p.c, p.shared
    demos = {}
    for key, look in shared["demos"].items():
        words = filled(c["demos"][key], c)
        icons = look.get("item_icons", [])
        for i, item in enumerate(words["items"]):
            item["icon"] = icons[i] if i < len(icons) else look["icon"]
        demos[key] = dict(look, **{k: v for k, v in words.items()}, lang=p.lang)
        demos[key].pop("item_icons", None)
    data = {
        "lang": p.lang,
        "brand": shared["brand"],
        "whatsapp": shared["whatsapp"],
        "functionsUrl": functions_url,
        "limits": shared["limits"],
        "services": [{"id": k, "name": fill(c["services"]["items"][k]["name"], c), "price": p.price(k)}
                     for k in shared["services_order"]],
        "text": filled({k: c[k] for k in ("a11y", "preview", "order", "wa", "types", "how")}, c),
        "demos": demos,
        "heroCycle": shared["hero_cycle"],
        "sceneDemo": shared["scene_demo"],
    }
    return f'<script type="application/json" id="site-data">{script_json(data)}</script>'


# ---------------------------------------------------------------- pages

LEFTOVER = re.compile(r"\{[a-z_]+(?::[a-z0-9_]+)?\}")
DATA_SCRIPT = re.compile(r'<script type="application/json" id="site-data">.*?</script>', re.S)


def render_page(template, c, page, site_url, functions_url):
    p = Page(c, page, site_url)
    meta = c["meta"] if page == "home" else c["pages"][page]
    values = {
        "lang": p.lang,
        "dir": "rtl" if p.lang == "he" else "ltr",
        "title": fill(meta["title"], c),
        "description": fill(meta["description"], c),
        "canonical": p.url(),
        "brand": p.shared["brand"],
        "locale": p.shared["locales"][p.lang],
        "og_image": f"{site_url}assets/og-{p.lang}.png",
        "og_alt": fill(c["meta"]["og_alt"], c),
        "base": p.base,
        "skip": c["a11y"]["skip"],
    }
    blocks = {
        "alternates": render_alternates(p),
        "rtl_css": f'<link rel="stylesheet" href="{p.base}assets/rtl.css">' if values["dir"] == "rtl" else "",
        "ld": structured_data(p) if page == "home" else "",
        "nav": render_nav(p),
        "main": "\n".join(fn(p) for fn in HOME_SECTIONS) if page == "home" else render_statement_page(p),
        "footer": render_footer(p),
        "data": page_data(p, functions_url) if page == "home" else "",
    }
    out = re.sub(r"\{\{(\w+)\}\}", lambda m: esc(values[m.group(1)]), template)
    out = re.sub(r"<!--@(\w+)-->", lambda m: blocks[m.group(1)], out)
    left = LEFTOVER.findall(DATA_SCRIPT.sub("", out))
    if left:
        raise BuildError(f"{p.lang} {page}: tokens left on the page: {', '.join(sorted(set(left)))}")
    return p.path, out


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

    template = (site_dir / "template.html").read_text(encoding="utf-8")
    pages = [render_page(template, langs[lang], page, site_url, functions_url)
             for lang in shared["languages"] for page in PAGES]

    if out.exists():
        if not safe_to_replace(out):
            raise BuildError(f"will not replace {out}: it is the project or a git checkout")
        shutil.rmtree(out)
    shutil.copytree(site_dir, out / "assets", ignore=shutil.ignore_patterns("template.html", ".DS_Store"))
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
