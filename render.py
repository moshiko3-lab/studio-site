"""Markup: every page's sections, built from one language's content and the kit's classes.

Each section follows its recipe in the taste-skill section library (sections-library.md) and the kit's
system.css: main > section, one .wrap, its h2 first, --h: 1 or 2. Text goes through Page.t(), which
fills the build tokens and escapes for HTML; nothing from content is written raw.
"""
import html
import json
import pathlib
import re
import urllib.parse

from content import BuildError, fill, filled, format_price

PAGES = ("home", "accessibility", "privacy", "credits")
FONT_PRELOAD = {"he": "rubik-hebrew.woff2"}
FONT_PRELOAD_DEFAULT = "rubik-latin.woff2"


# ---------------------------------------------------------------- addresses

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


def esc(value):
    return html.escape(str(value), quote=True)


ARROW = ('<svg class="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path class="m-arrow__stem" d="M1 6h8"/>'
         '<path class="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5"/></svg>')
# a chevron to the next screen, pointing the way the page reads (styles.css turns it for Hebrew and for "back")
STEP = ('<svg class="step-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5" fill="none" stroke="currentColor"'
        ' stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>')
CHECK = ('<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor"'
         ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')
SEND = ('<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 13V3.5M3.5 8 8 3.5 12.5 8" fill="none"'
        ' stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>')


# ---------------------------------------------------------------- products (site/products/*.html)

SLOT = re.compile(r'(<([a-z0-9]+)\b[^>]*?\bdata-slot="([a-z_]+)"[^>]*>)(</\2>)')
EACH = re.compile(r'<template data-each="items">(.*?)</template>', re.S)
ICON = re.compile(r'<use data-icon="icon"></use>')
PHOTO = re.compile(r'<img class="pd-photo" data-photo alt="">')
PHOTO_DIR = "assets/img/pv"          # NAME-360.webp and NAME-720.webp, square, from content/photos.json
PHOTO_SIZES = "(max-width: 640px) 90vw, 440px"
PRODUCT_TYPES = ("landing", "website", "flyer", "social", "deck", "app", "automation", "chat")
PREVIEW_TYPES = PRODUCT_TYPES[:7]   # the live preview draws these; the bot is shown, not previewed


class Products:
    """The product templates, filled the way site/products/README.md says (preview.js fills the same ones)."""

    def __init__(self, site_dir, photos=None):
        self.site_dir = pathlib.Path(site_dir)
        folder = self.site_dir / "products"
        self.templates = {t: (folder / f"{t}.html").read_text(encoding="utf-8").strip() for t in PRODUCT_TYPES}
        # the live preview's further screens of each product (preview.js SCREENS), filled in the browser only
        self.screens = {f.stem: f.read_text(encoding="utf-8").strip() for f in sorted((folder / "screens").glob("*.html"))}
        self.photos = dict(photos or {})   # the business photographs on disk, by name (content/photos.json)

    def photo(self, base, name):
        """The photograph's <img>, or nothing when the business has none: then its icon shows."""
        if name not in self.photos:
            return ""
        src = f"{base}{PHOTO_DIR}/{esc(name)}"
        return (f'<img class="pd-photo" data-photo="{esc(name)}" src="{src}-360.webp" '
                f'srcset="{src}-360.webp 360w, {src}-720.webp 720w" sizes="{PHOTO_SIZES}" alt="" '
                'loading="lazy" decoding="async">')

    def render(self, p, demo_id):
        look = p.shared["demos"][demo_id]
        words = filled(p.c["demos"][demo_id], p.c)
        href = f"{p.base}assets/icons.svg"
        icons = look.get("item_icons", [])

        def slots(text, values):
            return SLOT.sub(lambda m: m.group(1) + esc(values.get(m.group(3), "")) + m.group(4), text)

        def icon(text, name):
            return ICON.sub(f'<use data-icon="icon" href="{href}#i-{esc(name)}"></use>', text)

        def each(m):
            return "".join(slots(icon(m.group(1), icons[i] if i < len(icons) else look["icon"]), item)
                           for i, item in enumerate(words.get("items", [])))

        out = EACH.sub(each, self.templates[look["type"]])
        out = slots(icon(out, look["icon"]), words)
        out = PHOTO.sub(lambda m: self.photo(p.base, look.get("photo", look["icon"])), out)
        # data-ui marks a drawn mock for the kit and its checker; it stays empty, because a name would
        # make ui.js fetch assets/kit/ui/<name>/fragment.css, and the product's style is products.css
        attrs = (f'data-ui="" data-palette="{esc(look["palette"])}" data-fonts="{esc(look["fonts"])}" role="img" '
                 f'aria-label="{esc(words["brief"])}"')
        return out.replace("data-look", attrs, 1)


# ---------------------------------------------------------------- the page being built

class Page:
    """One page: its language content, its folder, and the helpers that need them."""

    def __init__(self, c, page, site_url, functions_url, products):
        self.c, self.page = c, page
        self.shared = c["_shared"]
        self.lang = c["_lang"]
        self.default = self.shared["default_language"]
        self.path = page_path(self.lang, page, self.default)
        self.base = "../" * self.path.count("/")
        self.site_url = site_url
        self.functions_url = functions_url
        self.products = products
        self.home = page == "home"

    def t(self, text):
        """Fill the build tokens, then escape for HTML."""
        return esc(fill(text, self.c))

    def url(self, lang=None, page=None):
        return self.site_url + page_path(lang or self.lang, page or self.page, self.default)

    def link(self, lang=None, page=None):
        return relative(self.path, page_path(lang or self.lang, page or self.page, self.default))

    def anchor(self, name):
        return f"#{name}" if self.home else f"{self.link(page='home')}#{name}"

    def wa(self, text=None):
        return esc(whatsapp_link(self.shared["whatsapp"], fill(text or self.c["wa"]["generic"], self.c)))

    def price(self, key):
        return format_price(self.c["_prices"][key])

    def product(self, demo_id):
        return self.products.render(self, demo_id)

    def wa_mark(self):
        """WhatsApp's own mark (simple-icons, in the sprite), before the words of a button that opens it."""
        return f'<svg class="i i--wa" aria-hidden="true"><use href="{self.base}assets/icons.svg#i-whatsapp"></use></svg>'

    def cta(self, cls="btn btn--primary", arrow=True, mark=True):
        mark = self.wa_mark() if mark and "btn" in cls.split() else ""
        return f'<a class="{cls}" href="{self.wa()}">{mark}{self.t(self.c["nav"]["cta"])}{ARROW if arrow else ""}</a>'


# ---------------------------------------------------------------- shell: nav and footer

# four links: the preview is on the first screen and the order is the nav's own button; each label's section
NAV_ITEMS = ("services", "work", "how", "faq")
NAV_TARGET = {"services": "prices", "work": "wall", "how": "process", "faq": "faq"}


def lang_links(p, names, cls):
    out = []
    for lang in p.shared["languages"]:
        current = ' aria-current="true"' if lang == p.lang else ""
        label = esc(p.shared["language_names"][lang])
        text = label if names else esc(p.shared["language_codes"][lang])
        aria = "" if names else f' aria-label="{label}"'
        out.append(f'<a href="{p.link(lang=lang)}" hreflang="{lang}" lang="{lang}"{aria}{current}>{text}</a>')
    return f'<nav class="{cls}" aria-label="{p.t(p.c["a11y"]["lang_switch"])}">{"".join(out)}</nav>'


# the logo: the Marea.Digital wordmark (site/logo.svg: Unbounded 600 and 300 set as paths, its full stop an ocean blue dot),
# inline so its letters take the text colour of the ground it stands on
def _logo_svg():
    svg = (pathlib.Path(__file__).resolve().parent / "site" / "logo.svg").read_text(encoding="utf-8").strip()
    svg = re.sub(r"<title>.*?</title>", "", svg)
    return svg.replace("<svg ", '<svg class="logo" aria-hidden="true" focusable="false" ', 1)


LOGO = _logo_svg()


def logo(p):
    href = "#top" if p.home else p.link(page="home")
    return (f'<a class="nav__logo" href="{href}" aria-label="{p.t(p.c["a11y"]["home"])}">'
            f'{LOGO}</a>')


def render_nav(p):
    n = p.c["nav"]
    items = []
    for key in NAV_ITEMS:
        # "work" leads to the gallery: the live client sites are tiles there, each with its own page (dossier.js)
        items.append(f'<div class="nav__item"><a class="nav__link" href="{p.anchor(NAV_TARGET[key])}">{p.t(n[key])}</a></div>')
    return (
        '<header class="nav">\n  <div class="wrap nav__bar">\n'
        f'    <a class="skip-link" href="#top">{p.t(p.c["a11y"]["skip"])}</a>\n'
        f'    {logo(p)}\n'
        f'    <nav class="nav__links" aria-label="{p.t(p.c["footer"]["site"])}">{"".join(items)}</nav>\n'
        f'    <div class="nav__actions">{lang_links(p, False, "lang")}{p.cta(arrow=False, mark=False)}</div>\n'
        # the sound switch: off until pressed (sound.js makes every note in the browser, no audio files)
        f'    <button class="snd" type="button" aria-pressed="false" data-sound data-on="{p.t(p.c["a11y"]["sound_off"])}" data-off="{p.t(p.c["a11y"]["sound_on"])}" '
        f'aria-label="{p.t(p.c["a11y"]["sound_on"])}"><span class="snd__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>\n'
        f'    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="{p.t(p.c["a11y"]["menu_open"])}">'
        '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>\n'
        '  </div>\n</header>')


def render_footer(p):
    f, n = p.c["footer"], p.c["nav"]
    close = ""
    if p.home:
        cl = p.c["close"]
        close = (
            '    <div class="closing__cta close--type">\n'
            f'      <div class="section-head"><h2 id="close-h">{p.t(cl["h2"])}</h2><p>{p.t(cl["lead"])}</p></div>\n'
            f'      {p.cta("btn btn--primary btn--xl btn--wide")}\n'
            '    </div>\n')
    site_links = "".join(f'<li><a href="{p.anchor(NAV_TARGET[k])}">{p.t(n[k])}</a></li>' for k in NAV_ITEMS)
    info_links = (
        f'<li><a href="mailto:{esc(p.shared["email"])}">{p.t(f["email"])}</a></li>'
        f'<li><a href="{p.link(page="accessibility")}">{p.t(f["accessibility"])}</a></li>'
        f'<li><a href="{p.link(page="privacy")}">{p.t(f["privacy"])}</a></li>'
        f'<li><a href="{p.link(page="credits")}">{p.t(f["credits"])}</a></li>')
    # off the home page the footer has no close above its links: it is as tall as they are
    labelled = ' aria-labelledby="close-h"' if p.home else f' aria-label="{p.t(f["nav_label"])}" data-screen="free"'
    return (
        f'<footer class="footer closing footer--statement ground-surface" id="contact"{labelled}>\n  <div class="wrap">\n' + close +
        '    <div class="closing__links">\n      <div class="grid">\n'
        f'        <div class="span-4 stack-4">{logo(p)}<p class="footer__lede">{p.t(f["line"])}</p></div>\n'
        f'        <div class="span-3 start-7 footer__col"><h3>{p.t(f["site"])}</h3><ul>{site_links}</ul></div>\n'
        f'        <div class="span-3 footer__col"><h3>{p.t(f["info"])}</h3><ul>{info_links}</ul></div>\n'
        '      </div>\n'
        f'      <div class="footer__legal"><span>{p.t(f["rights"])}</span>{lang_links(p, True, "lang lang--names")}</div>\n'
        '    </div>\n  </div>\n</footer>')


# ---------------------------------------------------------------- home sections

def head(p, sid, h2, lead=None, cls="section-head"):
    lead_html = f'<p class="t-lead measure">{p.t(lead)}</p>' if lead else ""
    return f'<div class="{cls}"><h2 id="{sid}-h">{p.t(h2)}</h2>{lead_html}</div>'


# The gate's loader, inline right after the gate so it runs while the page is still arriving (the page's modules
# run only once everything they need has come). The per cent is the page itself: parsed (DOMContentLoaded), the
# fonts in, and every picture of the first screen loaded (the window's load); the number eases after the real
# figure and takes at least 3 s, so the logo fills slowly. The light in the letters follows it. studio.js
# claims it (window.__moGate) and, when it is full, a wave crashes over the screen (wave.js); if studio.js never claims it, the gate gives
# way after 25 s.
GATE_LOADER = (
    "(function(){var d=document,h=d.documentElement;if(!h.classList.contains('intro-on'))return;"
    "var root=d.querySelector('[data-intro]'),load=root&&root.querySelector('[data-intro-load]');if(!load)return;"
    "h.classList.add('gate-ready');"
    "var pct=load.querySelector('[data-pct]'),water=load.querySelectorAll('[data-water]'),"
    "part={dom:0,fonts:0,load:0},W={dom:.4,fonts:.2,load:.4},t0=performance.now(),MIN=3000,shown=0,wait=null,full=false,claimed=false;"
    "if(d.fonts&&d.fonts.ready)d.fonts.ready.then(function(){part.fonts=1});else part.fonts=1;"
    "if(d.readyState!=='loading')part.dom=1;else d.addEventListener('DOMContentLoaded',function(){part.dom=1});"
    "if(d.readyState==='complete')part.load=1;else addEventListener('load',function(){part.load=1});"
    "setTimeout(function(){part.dom=part.fonts=part.load=1},15000);"
    "var prev=0;function tick(now){if(!root.isConnected)return;var dt=Math.min(.1,prev?(now-prev)/1000:.016);prev=now;"
    "var tg=(part.dom*W.dom+part.fonts*W.fonts+part.load*W.load)*100,cap=Math.max(0,Math.min(tg,(now-t0)/MIN*100));"
    "shown+=Math.max(0,cap-shown)*(1-Math.exp(-dt*4.5));if(cap-shown<.4)shown=Math.max(shown,cap);var n=Math.floor(shown);"
    "if(pct.textContent!=n){pct.textContent=n;load.setAttribute('aria-valuenow',n)}"
    "var tr='translate('+(-(now/2600*80)%80).toFixed(2)+' '+(132-shown/100*144).toFixed(2)+')';for(var i=0;i<water.length;i++)water[i].setAttribute('transform',tr);"
    "if(n>=100){full=true;root.classList.add('is-loaded');if(wait){var w=wait;wait=null;w()}return}requestAnimationFrame(tick)}"
    "requestAnimationFrame(tick);"
    "setTimeout(function(){if(!claimed){h.classList.remove('intro-on','gate-ready')}},25000);"
    "window.__moGate={claim:function(){claimed=true},whenFull:function(cb){full?cb():(wait=cb)}}"
    "})()")

# the logo filling as the page loads: the wordmark's letters are a mask, so what shows through them is a faint
# empty glass and, rising in it, light with a gentle wave on its top; the blue full stop fills in its own blue.
# The loader moves both fills (every [data-water]) and drifts the wave sideways.
def _logo_fill():
    svg = (pathlib.Path(__file__).resolve().parent / "site" / "logo.svg").read_text(encoding="utf-8")
    vb = re.search(r'viewBox="([^"]+)"', svg).group(1)
    x0, y0, w, h = (float(v) for v in vb.split())
    letters = "".join(f'<path d="{d}"/>' for d in re.findall(r'<path d="([^"]+)"', svg))
    # masks, not clip paths: Chrome merges a clip path's shapes wrongly where a letter's parts overlap (the g)
    dot = re.search(r'<circle[^>]*\bcx="([^"]+)"[^>]*\bcy="([^"]+)"[^>]*\br="([^"]+)"', svg)
    cx, cy, r = dot.groups()
    # a wave 80 units long, 5 high, wide enough to drift one length either way, filled down past the foot
    lo, hi = int(x0) - 160, int(x0 + w) + 160
    box = f'x="{x0}" y="{y0}" width="{w}" height="{h}"'
    wave = f"M{lo} 0" + "".join(f"Q{x + 20} -5 {x + 40} 0T{x + 80} 0" for x in range(lo, hi, 80)) + f"V{int(h) + 60}H{lo}Z"
    return (f'<svg class="intro__logo" viewBox="{vb}" aria-hidden="true" focusable="false"><defs>'
            f'<mask id="intro-word" maskUnits="userSpaceOnUse" {box}><g fill="#fff">{letters}</g></mask>'
            f'<mask id="intro-dot" maskUnits="userSpaceOnUse" {box}><circle cx="{cx}" cy="{cy}" r="{r}" fill="#fff"/></mask>'
            f'<path id="intro-wave" d="{wave}"/></defs>'
            f'<g mask="url(#intro-word)"><rect class="intro__glass" {box}/>'
            '<g data-water transform="translate(0 132)"><use class="intro__ink" href="#intro-wave"/></g></g>'
            f'<g mask="url(#intro-dot)"><rect class="intro__glass intro__glass--dot" {box}/>'
            '<g data-water transform="translate(0 132)"><use class="intro__ink intro__ink--dot" href="#intro-wave"/></g></g>'
            '</svg>')


LOGO_FILL = _logo_fill()


def render_intro(p):
    """The entrance gate (home only, once a session; the head's script decides whether it shows, studio.js runs
    it): the logo fills with light as the page loads, the sound one press away; when it is full a wave crashes
    over the screen and, as it drains away, the home page is there (wave.js). A way past it at the foot."""
    g = p.c["gate"]
    return ('<div class="intro" data-intro role="dialog" aria-modal="true" aria-label="' + esc(p.shared["brand"]) + '">'
            f'<div class="intro__load" data-intro-load role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" '
            f'aria-label="{p.t(g["loading"])}">{LOGO_FILL}'
            '<span class="intro__pct" aria-hidden="true"><b data-pct>0</b><small>%</small></span>'
            f'<span class="intro__label" aria-hidden="true">{p.t(g["loading"])}</span></div>'
            # two quiet chips at the foot: the sound (a press is what lets a browser play it) and the way past it
            '<div class="intro__gate">'
            '<button class="intro__chip" type="button" data-gate="sound" aria-pressed="false">'
            '<span class="intro__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
            f'{p.t(g["sound"])}</button>'
            f'<button class="intro__chip intro__chip--skip" type="button" data-gate="skip">{p.t(g["quiet"])}</button>'
            f'</div></div>\n<script>{GATE_LOADER}</script>\n')


# the figure at the desk under the hero's box (desk.js moves him): a chair, a desk with a screen, a keyboard and a
# cup, and a man drawn from a few joints, his far side a shade darker. The screen's own words and the page that
# draws itself there are HTML laid over the screen's glass (styles.css .hero-desk__screen). Decoration only.
HERO_DESK = (
    '<div class="hero-desk" data-hero-desk aria-hidden="true">'
    '<svg viewBox="0 0 480 260" focusable="false">'
    '<defs><radialGradient id="desk-glow" cx="50%" cy="50%" r="50%">'
    '<stop offset="0" stop-color="#5fc4e6" stop-opacity=".55"/><stop offset="1" stop-color="#5fc4e6" stop-opacity="0"/></radialGradient></defs>'
    '<ellipse class="desk-glow" cx="330" cy="92" rx="190" ry="110" fill="url(#desk-glow)"/>'
    '<line class="desk-floor" x1="40" y1="238" x2="460" y2="238"/>'
    '<ellipse class="desk-shade" cx="174" cy="238" rx="48" ry="5"/><ellipse class="desk-shade" cx="332" cy="238" rx="120" ry="6"/>'
    # the chair: back, seat, post and base
    '<g class="desk-chair"><line x1="142" y1="174" x2="131" y2="112"/><line x1="136" y1="177" x2="200" y2="177"/>'
    '<line x1="168" y1="180" x2="168" y2="220"/><line x1="142" y1="224" x2="194" y2="224"/>'
    '<circle cx="142" cy="229" r="3"/><circle cx="194" cy="229" r="3"/></g>'
    # his far side, then his body, head and near leg
    '<g class="desk-man">'
    '<line class="m-pants m-far" data-p="far-thigh"/><line class="m-pants m-far m-shin" data-p="far-shin"/><line class="m-shoe m-far" data-p="far-shoe"/>'
    '<line class="m-shirt m-far m-sleeve" data-p="far-up"/><line class="m-skin m-far m-fore" data-p="far-fore"/><circle class="m-skin m-far" r="4.4" data-p="far-hand"/>'
    '<line class="m-skin m-neck" data-p="neck"/><line class="m-shirt m-torso" data-p="torso"/>'
    '<g data-p="head"><circle class="m-skin" r="14"/>'
    '<path class="m-hair" d="M-14 3C-16-9-7-17 3-16 9-15 13-11 14-6 8-9 1-8-3-5-6-2-7 2-8 7Z"/>'
    '<circle class="m-eye" cx="7" cy="-1" r="1.5"/></g>'
    '<line class="m-pants" data-p="near-thigh"/><line class="m-pants m-shin" data-p="near-shin"/><line class="m-shoe" data-p="near-shoe"/>'
    '</g>'
    # the desk: legs, top, the screen on its stand, the keyboard and a cup with its steam
    '<g class="desk-desk"><line x1="250" y1="152" x2="250" y2="236"/><line x1="440" y1="152" x2="440" y2="236"/>'
    '<rect class="desk-top" x="214" y="146" width="238" height="6" rx="3"/></g>'
    '<g class="desk-screen"><rect class="desk-stand" x="347" y="126" width="9" height="16"/><rect class="desk-stand" x="327" y="141" width="49" height="5" rx="2.5"/>'
    '<rect class="desk-bezel" x="282" y="38" width="139" height="90" rx="6"/><rect class="desk-glass" x="287" y="43" width="129" height="80" rx="3"/></g>'
    '<rect class="desk-keys" x="226" y="141" width="58" height="5" rx="2"/>'
    '<g class="desk-cup"><path class="desk-steam" d="M434 128c-4-5 4-8 0-13s4-8 0-13"/><path class="desk-steam desk-steam--2" d="M441 129c-4-5 4-8 0-13s4-8 0-13"/>'
    '<path class="desk-mug" d="M430 131h14v12a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3Z"/><path class="desk-handle" d="M444 134h2.5a3.5 3.5 0 0 1 0 7H444"/></g>'
    # his near arm, over the desk
    '<g class="desk-man"><line class="m-shirt m-sleeve" data-p="near-up"/><line class="m-skin m-fore" data-p="near-fore"/><circle class="m-skin" r="4.6" data-p="near-hand"/></g>'
    '</svg>'
    # the screen's glass: a cursor while he waits, the visitor's words as they write, then a page drawing itself
    '<div class="hero-desk__screen">'
    '<div class="desk-scr desk-scr--wait"><i class="desk-caret"></i></div>'
    '<div class="desk-scr desk-scr--type"><span class="desk-prompt">&gt;</span> <span data-desk-text></span><i class="desk-caret"></i></div>'
    '<div class="desk-scr desk-scr--build"><b class="w-bar"></b><b class="w-hero"><span data-desk-write dir="auto"></span></b><b class="w-line"></b><b class="w-line w-line--short"></b>'
    '<span class="w-row"><b></b><b></b><b></b></span><b class="w-btn"></b></div>'
    '</div></div>'
)


def render_hero(p):
    h = p.c["hero"]
    v = p.c["preview"]
    limits = p.shared["limits"]
    # the client's own closing line, set on its own line in the accent
    tail = f' <span class="hero__tail">{p.t(h["h1_tail"])}</span>' if h.get("h1_tail") else ""
    return (
        '<section class="hero hero--split" data-enter aria-labelledby="hero-h">\n'
        '  <div class="wrap"><div class="hero-text grid hero__grid">\n'
        # span-6, not the kit's span-5: Frank Ruhl Libre 900 sets wide, and at span-5 a 49-character h1 (the
        # hero's maxChars) takes four lines in English and Spanish; at span-6 it takes three in all three languages
        '    <div class="hero__text span-6">\n'
        f'      <p class="hero__kicker"><span class="dot" aria-hidden="true"></span>{p.t(h["fact"])}</p>\n'
        f'      <h1 id="hero-h">{p.t(h["h1"])}{tail}</h1>\n'
        # the live demo on the first screen: one sentence about the business builds its page in the gallery
        # (live.js); with no script the form is hidden and the WhatsApp button is the way in
        '      <form class="hero-try" data-try-form data-js-only novalidate>\n'
        f'        <label class="hero-try__label" for="hero-try">{p.t(v["try_label"])}</label>\n'
        f'        <div class="hero-try__box"><input id="hero-try" class="hero-try__input" name="text" type="text" autocomplete="off" '
        f'minlength="{limits["preview_min_chars"]}" maxlength="{limits["preview_max_chars"]}" placeholder="{p.t(v["try_placeholder"])}" '
        'aria-describedby="hero-try-error">'
        f'<button class="btn btn--primary hero-try__go" type="submit">{p.t(v["try_submit"])}{ARROW}</button></div>\n'
        '        <p class="field__error hero-try__error" id="hero-try-error" hidden></p>\n'
        '        <p class="hero-try__status" role="status" aria-live="polite" data-try-status></p>\n'
        '      </form>\n'
        f'      <div class="btn-row hero__order" data-nojs>{p.cta("btn btn--secondary")}</div>\n'
        '    </div>\n'
        '    <div class="hero__media hero__media--ui span-6 start-7" data-ui="" data-visual data-hero-stage>\n'
        f'      <div class="hero-ask"><span class="hero-ask__label">{p.t(h["window_label"])}</span>'
        '<span class="hero-ask__text" data-hero-brief></span></div>\n'
        # no sample on the first screen (at the client's word): a man waits at his desk under the box, and
        # types with the visitor as they write; their page then builds in the frame and comes up in front of
        # him (desk.js, live.js), and the 360 gallery below shows the work
        f'      {HERO_DESK}\n'
        '      <div class="hero-product" id="hero-product" data-hero-product></div>\n'
        # the product's screens (reel.js): a segment for each that fills as it builds, then their tabs; the
        # line says which is building or on show, and "Show all" ends the build
        f'      <div class="hero-reel" data-hero-reel role="group" aria-label="{p.t(v["reel"]["region"])}" hidden>\n'
        f'        <div class="hero-reel__bar"><button class="hero-reel__nav hero-reel__nav--prev" type="button" data-reel-prev aria-label="{p.t(v["reel"]["prev"])}" disabled>{STEP}</button>'
        f'<div class="hero-reel__steps" role="tablist" aria-label="{p.t(v["reel"]["region"])}" data-reel-steps></div>'
        f'<button class="hero-reel__nav" type="button" data-reel-next aria-label="{p.t(v["reel"]["next"])}" disabled>{STEP}</button></div>\n'
        f'        <div class="hero-reel__foot"><p class="hero-reel__label" data-reel-label aria-live="polite"></p>'
        f'<button class="hero-reel__skip" type="button" data-reel-skip hidden>{p.t(v["reel"]["skip"])}</button></div>\n'
        '      </div>\n'

        # under the visitor's own page, once it is built (live.js): what it is, and the two ways on from it,
        # the real one ordered on WhatsApp with their request in the message, or another wording
        '      <div class="hero-yours" data-hero-yours hidden>\n'
        '        <p class="hero-yours__note" data-yours-note></p>\n'
        f'        <div class="hero-yours__acts"><a class="btn btn--primary" data-yours-order href="{p.wa()}" target="_blank" rel="noopener">'
        f'{p.wa_mark()}{p.t(v["order"])}{ARROW}</a>'
        f'<button class="btn btn--secondary" type="button" data-yours-again>{p.t(v["retry"])}</button></div>\n'
        '      </div>\n'
        '    </div>\n'
        '  </div></div>\n'
        # the seven product templates, unfilled: the live preview (live.js) and the gallery draw from them
        f'{product_templates(p)}\n'
        '</section>')


def render_how(p):
    w = p.c["how"]
    s = w["screen"]
    demo = p.shared["scene_demo"]
    look = p.shared["demos"][demo]
    brief = fill(p.c["demos"][demo]["brief"], p.c)
    steps = "".join(f"<li>{p.t(x)}</li>" for x in w["steps"])
    picked = ' class="is-picked"'
    types = "".join(
        f'<span{picked if t == look["type"] else ""}>{p.t(p.c["types"][t])}</span>'
        for t in ("landing", "flyer", "deck", "app"))
    return (
        '<section class="sc" id="how" data-big-scene="product-assembles-into-its-action" data-big-scene-opts=\'{"hold":1}\' '
        'style="--h: 1" aria-labelledby="how-h">\n'
        '  <div class="sc__stage">\n'
        '    <div class="pa__copy">\n'
        f'      <h2 id="how-h">{p.t(w["h2"])}</h2>\n'
        f'      <ol class="pa__steps">{steps}</ol>\n'
        f'      <p class="pa__close">{p.t(w["close"])}</p>\n'
        '    </div>\n'
        '    <div class="pa__screen" data-ui>\n'
        f'      <div class="pa__row rq-head"><span>{p.t(s["title"])}</span><span class="rq-tag">{p.t(s["tab"])}</span></div>\n'
        f'      <div class="pa__row"><div class="rq-field">{esc(brief)}</div></div>\n'
        f'      <div class="pa__row" data-at="2"><div class="rq-types">{types}</div></div>\n'
        f'      <div class="pa__row" data-at="3"><div class="rq-look pd" data-palette="{esc(look["palette"])}" data-fonts="{esc(look["fonts"])}">'
        f'<i class="rq-sw rq-sw--bg"></i><i class="rq-sw rq-sw--accent"></i><i class="rq-sw rq-sw--ink"></i>'
        f'<em>{p.t(s["font_sample"])}</em></div></div>\n'
        f'      <div class="pa__row rq-draft" data-at="4">{p.product(demo)}</div>\n'
        f'      <div class="pa__row pa__row--action"><a href="#order" data-at="5" data-action>{p.t(s["action"])}</a> '
        f'<span class="rq-state" data-at="5">{CHECK}{p.t(s["state"])}</span></div>\n'
        '    </div>\n'
        '  </div>\n'
        '</section>')


# three prices in large type, ahead of the full list: the page, the website and the system, at the prices the
# services section lists (content/shared.json); nothing here is a price of its own
PRICE_KEYS = ("landing", "website", "app")


def render_prices(p):
    pr, s = p.c["pricing"], p.c["services"]
    cards = []
    for key in PRICE_KEYS:
        item = s["items"][key]
        # the label stands on its own line over the big number, so it is a word, not "from {price}"
        amount = f'{p.t(pr["from_label"])} <b class="price__n">{esc(p.price(key))}</b>'
        cards.append(
            f'<article class="card price span-4 m-nolift"><h3>{p.t(item["name"])}</h3>'
            f'<p class="price__from svc__price">{amount}</p>'
            f'<p class="price__days"><span class="sr-only">{p.t(s["delivery_label"])}: </span>{p.t(item["delivery"])}</p>'
            f'<p class="price__inc">{p.t(item["includes"])}</p>'
            f'<p class="price__order"><a class="link" href="#order" data-service="{esc(key)}">{p.t(s["order_link"])}'
            f'<span class="sr-only">: {p.t(item["name"])}</span></a></p></article>')
    # every other service in one quiet row under the three cards: its name, how long, from what price
    more = []
    for key in p.shared["services_order"]:
        if key in PRICE_KEYS:
            continue
        item = s["items"][key]
        price = p.t(s["from"]).replace("{price}", esc(p.price(key)))
        if key == "bot":
            price += f' <span class="svc__monthly">{p.t(s["monthly"])}</span>'
        more.append(f'<li><b>{p.t(item["name"])}</b><span class="prices__days">{p.t(item["delivery"])}</span>'
                    f'<span class="svc__price">{price}</span></li>')
    return (
        '<section class="section prices" id="prices" aria-labelledby="prices-h">\n  <div class="wrap">\n'
        f'    {head(p, "prices", pr["h2"], pr["lead"])}\n'
        f'    <div class="grid prices__grid">{"".join(cards)}</div>\n'
        f'    <ul class="prices__more">{"".join(more)}</ul>\n'
        '  </div>\n</section>')


SERVICE_DEMO = {k: f"svc_{k}" for k in ("landing", "website", "flyer", "posts10", "deck", "app", "automation", "bot")}
# where each product sits in its panel (ui/cards.css): a page, a deck or a flow cut by the corner like a
# window, a page or an app rising out of the foot, the flyer and the chat whole from the top right (at-right
# narrows them to the panel); three placements in each row of four
SERVICE_PLACE = {"landing": "at-corner", "website": "at-rise", "flyer": "at-right", "posts10": "at-corner",
                 "deck": "at-corner", "app": "at-rise", "automation": "at-corner", "bot": "at-right"}


def render_services(p):
    s = p.c["services"]
    cards = []
    for key in p.shared["services_order"]:
        item = s["items"][key]
        demo = SERVICE_DEMO[key]
        price = p.t(s["from"]).replace("{price}", esc(p.price(key)))
        if key == "bot":
            price += f' <span class="svc__monthly">{p.t(s["monthly"])}</span>'
        cards.append(
            f'<article class="card card--row span-3 m-nolift svc" id="svc-{key}">'
            f'<div class="svc__text"><h3>{p.t(item["name"])}</h3><p>{p.t(item["includes"])}</p>'
            f'<p class="svc__meta"><span class="svc__price">{price}</span>'
            f'<span class="svc__days"><span class="sr-only">{p.t(s["delivery_label"])}: </span>{p.t(item["delivery"])}</span></p>'
            f'<p class="svc__order"><a class="link" href="#order" data-service="{esc(key)}">{p.t(s["order_link"])}'
            f'<span class="sr-only">: {p.t(item["name"])}</span></a></p></div>'
            f'<div class="panel" data-visual><div class="stage stage--fade-br">'
            f'<div class="{SERVICE_PLACE[key]} svc__product" data-type="{esc(p.shared["demos"][demo]["type"])}" data-m-loop>{p.product(demo)}</div>'
            '</div></div></article>')
    # two screens as two groups (system.css .g2): the heading and four cards, then four more; each row
    # runs to its screen's foot, so neither screen is a short row over an empty ground
    half = len(cards) // 2
    return (
        '<section class="section g2" id="services" aria-labelledby="services-h">\n  <div class="wrap">\n'
        f'    <div class="group">{head(p, "services", s["h2"], s["lead"])}\n'
        f'    <div class="grid svc-grid">{"".join(cards[:half])}</div></div>\n'
        f'    <div class="grid svc-grid">{"".join(cards[half:])}</div>\n'
        f'    <div class="btn-row svc-phone-cta">{p.cta("btn btn--primary")}</div>\n'
        '  </div>\n</section>')


def statement_vw(text):
    """The statement's size in vw: as large as the type moment takes (12.6vw) while the line still sets
    in three lines across the wrap (about 89vw), at about .55em a letter in the display face."""
    return round(min(12.6, 3 * 89 / (0.55 * max(len(text), 1))), 1)


def statement_vw_phone(text):
    """On a phone (wrap about 86vw) as large as the longest word allows at about .62em a letter, and
    no more than about five lines of the whole line, so the type fills its screen."""
    longest = max((len(w) for w in text.split()), default=1)
    return round(min(20.0, 86 / (0.62 * longest), 86 * 5 / (0.55 * max(len(text), 1))), 1)


def render_statement(p):
    st = p.c["statement"]
    return (
        '<section class="section statement" id="statement" aria-labelledby="statement-h">\n  <div class="wrap">\n'
        f'    <h2 id="statement-h" class="mo-lt__type" data-moment="liquid-type" style="--lt-vw: {statement_vw(p.t(st["h2"]))}; --lt-vw-m: {statement_vw_phone(p.t(st["h2"]))}">{p.t(st["h2"])}</h2>\n'
        f'    <p class="t-lead measure statement__lead">{p.t(st["lead"])}</p>\n'
        '  </div>\n</section>')


def render_preview(p):
    v = p.c["preview"]
    limits = p.shared["limits"]
    demo = p.shared["scene_demo"]
    ideas = "".join(f'<li><button type="button">{p.t(i)}</button></li>' for i in v["ideas"])
    counter = p.t(v["counter"]).replace("{count}", "0")
    product = p.product(demo)
    # two screens as two groups (system.css .g2). Screen one: the box, with the phone beside it, so the
    # visitor sees the result where they typed. Screen two: the same result on a desktop, filling it.
    return (
        '<section class="section g2 ground-inverse" id="preview" data-moment="iris-opens" data-moment-opts=\'{"from": "base"}\' aria-labelledby="preview-h">\n  <div class="wrap">\n'
        '    <div class="group"><div class="grid pv-top">\n'
        '      <div class="span-6 pv-ask">\n'
        f'        {head(p, "preview", v["h2"], v["lead"])}\n'
        '        <form class="cx cx-prompt pv-form" data-cx-seed="3" data-preview-form data-js-only novalidate>\n'
        f'          <label class="pv-label" for="pv-input">{p.t(v["label"])}</label>\n'
        '          <div class="cx-prompt__box">\n'
        f'            <textarea id="pv-input" class="cx-prompt__input" name="text" rows="2" minlength="{limits["preview_min_chars"]}" '
        f'maxlength="{limits["preview_max_chars"]}" placeholder="{p.t(v["placeholder"])}" aria-describedby="pv-count pv-error"></textarea>\n'
        '            <div class="cx-prompt__bar">\n'
        f'              <span class="cx-prompt__chip" id="pv-count"><span class="cx-prompt__dot" aria-hidden="true"></span>{counter}</span>\n'
        f'              <button type="submit" class="cx-prompt__send" aria-label="{p.t(v["submit"])}">{SEND}</button>\n'
        '            </div>\n'
        '          </div>\n'
        '          <p class="field__error pv-error" id="pv-error" hidden></p>\n'
        f'          <ul class="cx-prompt__hints" aria-label="{p.t(v["ideas_label"])}">{ideas}</ul>\n'
        '        </form>\n'
        f'        <p class="pv-nojs" data-nojs>{p.t(v["nojs"])} {p.cta("link", arrow=False)}</p>\n'
        '        <div class="pv-bar">\n'
        '          <p class="pv-status" role="status" aria-live="polite" data-preview-status></p>\n'
        f'          <div class="btn-row pv-actions" data-preview-actions hidden><a class="btn btn--secondary" href="#order" data-preview-order>{p.t(v["order"])}</a>'
        f'<button class="btn btn--secondary" type="button" data-preview-retry>{p.t(v["retry"])}</button></div>\n'
        '        </div>\n'
        '      </div>\n'
        f'      <div class="span-6 start-7 pv-phone-col"><div class="pv-phone" data-ui="" data-visual aria-hidden="true">{product}</div></div>\n'
        '    </div></div>\n'
        '    <div class="group pv-bottom">\n'
        f'      <div class="fill pv-result" data-visual data-preview-result aria-label="{p.t(v["result_label"])}" role="region">\n'
        f'        <div class="pv-desk">{product}</div>\n'
        '      </div>\n'
        f'      <p class="pv-note">{p.t(v["disclaimer"])}</p>\n'
        '    </div>\n'
        '  </div>\n'
        f'{product_templates(p)}\n'
        '</section>')


def product_templates(p):
    """The seven product templates, unfilled, for preview.js to fill in the browser (site/products/README.md)."""
    return "\n".join([f'<template data-product="{t}">{p.products.templates[t]}</template>' for t in PREVIEW_TYPES] +
                     [f'<template data-screen="{esc(k)}">{v}</template>' for k, v in p.products.screens.items()])


# The process (#process): a client in an armchair orders on her phone, and the phone beside her is that phone up
# close: the chat with the studio plays the three steps as the visitor scrolls (process.js). Her request and the
# preview she made, the reply; the first draft, her change, the second; the files and her thanks. Without the
# script, or under reduced motion, the whole chat lies written and she sits with the phone raised. The stage is
# decoration (aria-hidden): every word that matters is in the list beside it.
PROC_PERSON = (
    '<svg class="proc__person" viewBox="-4 36 214 230" preserveAspectRatio="xMaxYMax meet" focusable="false">'
    '<defs><radialGradient id="proc-glow" cx="50%" cy="50%" r="50%">'
    '<stop offset="0" stop-color="#7fd3ef" stop-opacity=".7"/><stop offset="1" stop-color="#7fd3ef" stop-opacity="0"/></radialGradient>'
    '<radialGradient id="proc-lamp" cx="50%" cy="50%" r="50%">'
    '<stop offset="0" stop-color="#f3e2bc" stop-opacity=".22"/><stop offset="1" stop-color="#f3e2bc" stop-opacity="0"/></radialGradient></defs>'
    '<ellipse class="c-shade" cx="122" cy="262" rx="92" ry="7"/>'
    # the armchair: its back, seat cushion, arm and legs
    '<g class="c-chair"><path class="c-chair__back" d="M44 214 C34 170 36 132 52 112 C60 104 74 104 80 114 C88 140 90 180 92 206 Z"/>'
    '<rect class="c-chair__seat" x="58" y="196" width="128" height="26" rx="12"/>'
    '<rect class="c-chair__base" x="52" y="218" width="140" height="22" rx="8"/>'
    '<line class="c-chair__leg" x1="64" y1="240" x2="60" y2="258"/><line class="c-chair__leg" x1="180" y1="240" x2="184" y2="258"/></g>'
    # a lamp beside the chair, and a plant
    '<ellipse class="c-lamp__light" cx="24" cy="128" rx="78" ry="64"/>'
    '<g class="c-lamp"><line x1="24" y1="258" x2="24" y2="104"/><line x1="12" y1="258" x2="36" y2="258"/>'
    '<path class="c-lamp__shade" d="M6 104 L42 104 L35 76 L13 76 Z"/></g>'
    # the glow of her screen, on her face and hands
    '<ellipse class="c-glow" data-p="glow" rx="46" ry="40" fill="url(#proc-glow)"/>'
    # her far side, then her body, the phone, her head and near leg
    '<g class="c-woman">'
    '<line class="w-pants w-far" data-p="far-thigh"/><line class="w-pants w-far w-shin" data-p="far-shin"/><line class="w-shoe w-far" data-p="far-shoe"/>'
    '<line class="w-top w-far w-sleeve" data-p="far-up"/><line class="w-skin w-far w-fore" data-p="far-fore"/><circle class="w-skin w-far" r="4.2" data-p="far-hand"/>'
    '<line class="w-skin w-neck" data-p="neck"/><line class="w-top w-torso" data-p="torso"/>'
    '<g data-p="head"><circle class="w-skin" r="13.5"/>'
    '<path class="w-hair" d="M-14 2C-16-10-7-17 3-16 10-15 14-10 14-4 7-8 0-8-4-5-8-2-9 3-10 8Z"/>'
    '<circle class="w-hair" cx="-12" cy="-12" r="6.5"/><circle class="w-eye" cx="7" cy="-1" r="1.4"/></g>'
    '<line class="w-pants" data-p="near-thigh"/><line class="w-pants w-shin" data-p="near-shin"/><line class="w-shoe" data-p="near-shoe"/>'
    '<g data-p="phone"><rect class="c-phone" x="-4.6" y="-9" width="9.2" height="18" rx="2.2"/><rect class="c-phone__glass" x="-3.6" y="-7.8" width="7.2" height="15.6" rx="1.4"/></g>'
    '<line class="w-top w-sleeve" data-p="near-up"/><line class="w-skin w-fore" data-p="near-fore"/><circle class="w-skin" r="4.4" data-p="near-hand"/>'
    '</g>'
    # what comes to her phone: a ping over her head as a message arrives
    '<g data-p="ping"><g class="c-ping"><circle r="9"/><path d="M-4 0.5 L-1 3.5 L4.5 -3"/></g></g>'
    '</svg>')

# a chat's double tick (read)
TICKS = ('<svg class="proc__ticks" viewBox="0 0 18 11" aria-hidden="true"><path d="M1 6l3 3 6-7"/><path d="M7 7.5l1.5 1.5 6-7"/></svg>')
FILE_EXTS = ("ZIP", "FIG", "PDF")


def proc_msg(at, body, me=False, kind="", time=""):
    cls = "proc__msg" + (" proc__msg--me" if me else "") + (f" proc__msg--{kind}" if kind else "")
    foot = f'<span class="proc__time">{time}{TICKS if me else ""}</span>'
    return f'<div class="{cls}" data-at="{at}">{body}{foot}</div>'


def process_chat(p):
    pr = p.c["process"]
    ch = pr["chat"]
    v1, v2, v3 = (s["visual"] for s in pr["steps"])
    demo = p.shared["scene_demo"]
    draft = p.product(demo)
    icon = p.shared["demos"][demo]["icon"]
    # the second draft: the main photograph changed and the button made bigger, as she asked
    draft2 = draft.replace(f"pv/{icon}-", "pv/heart-pulse-").replace(f'data-photo="{icon}"', 'data-photo="heart-pulse"')
    files = "".join(
        f'<li><svg class="i" aria-hidden="true"><use href="{p.base}assets/icons.svg#i-file-text"></use></svg>'
        f'<span>{p.t(name)}</span><small>{FILE_EXTS[k] if k < len(FILE_EXTS) else ""}</small></li>'
        for k, name in enumerate(v3["files"]))
    attach = (f'<span class="proc__card"><svg class="i" aria-hidden="true"><use href="{p.base}assets/icons.svg#i-wand-sparkles"></use></svg>'
              f'<span><b>{p.t(ch["attach"])}</b><small>{esc(p.shared["brand"])}</small></span></span>')
    msgs = [
        proc_msg(".04", f'<p>{p.t(v1["out"])}</p>', me=True, time="10:02"),
        proc_msg(".1", attach, me=True, kind="card", time="10:02"),
        proc_msg(".2", f'<p>{p.t(v1["in"])}</p>', time="10:05"),
        proc_msg(".36", f'<div class="proc__shot">{draft}</div><p>{p.t(v2["label"])}</p>', kind="shot", time="12:30"),
        proc_msg(".47", f'<p class="proc__quote">{p.t(v2["label"])}</p><p>{p.t(v2["note"])}</p>', me=True, time="12:41"),
        proc_msg(".57", f'<div class="proc__shot proc__shot--2">{draft2}</div><p>{p.t(ch["draft2"])}</p>', kind="shot", time="16:05"),
        f'<p class="proc__day" data-at=".69">{p.t(ch["today"])}</p>',
        proc_msg(".72", f'<p class="proc__files-h">{p.t(ch["files"])}</p><ul class="proc__files">{files}</ul>', kind="files", time="11:20"),
        proc_msg(".84", f'<p>{p.t(ch["thanks"])}</p>', me=True, time="11:23"),
    ]
    return (
        '<div class="proc__phone">'
        '<div class="proc__head"><span class="proc__av">'
        f'<img src="{p.base}assets/mark.svg" alt="" width="20" height="20"></span>'
        f'<span class="proc__who"><b>{esc(p.shared["brand"])}</b><small>{p.t(ch["online"])}</small></span></div>'
        f'<div class="proc__chat" data-proc-chat>{"".join(msgs)}'
        '<div class="proc__typing" data-proc-typing><i></i><i></i><i></i></div></div>'
        f'<div class="proc__bar"><span>{p.t(ch["placeholder"])}</span><i></i></div>'
        '</div>')


def render_process(p):
    pr = p.c["process"]
    steps = "".join(
        f'<li class="proc__step{" is-on" if i == 0 else ""}"><span class="proc__no" aria-hidden="true">{i + 1:02d}</span>'
        f'<div><h3>{p.t(s["title"])}</h3><p>{p.t(s["text"])}</p></div></li>'
        for i, s in enumerate(pr["steps"]))
    return (
        '<section class="section proc" id="process" style="--h: 2; --hm: 2" aria-labelledby="process-h">\n'
        '  <div class="proc__pin">\n'
        '  <div class="wrap proc__grid">\n'
        f'    <div class="proc__text"><h2 id="process-h">{p.t(pr["h2"])}</h2><ol class="proc__steps">{steps}</ol></div>\n'
        f'    <div class="proc__stage" aria-hidden="true">{PROC_PERSON}{process_chat(p)}</div>\n'
        '  </div>\n  </div>\n</section>')


def render_faq(p):
    q = p.c["faq"]
    items = "".join(f'<details open><summary>{p.t(i["q"])}</summary><p>{p.t(i["a"])}</p></details>' for i in q["items"])
    return (
        '<section class="section" id="faq" aria-labelledby="faq-h">\n  <div class="wrap"><div class="grid faq-grid">\n'
        f'    <div class="span-5 faq-head"><h2 id="faq-h">{p.t(q["h2"])}</h2>'
        f'<p><a class="link" href="#order">{p.t(p.c["nav"]["cta"])}</a></p></div>\n'
        f'    <div class="faq span-6 start-7">{items}</div>\n'
        '  </div></div>\n</section>')


def field_error(fid, text, p):
    return f'<p class="field__error" id="{fid}-err" hidden>{p.t(text)}</p>'


def render_order(p):
    o = p.c["order"]
    wz, fm = o["wizard"], o["form"]
    limits = p.shared["limits"]
    names = p.c["services"]["items"]
    chips = "".join(
        f'<label class="chip"><input type="radio" name="service" value="{esc(k)}" required aria-describedby="wz-service-err">'
        f'<span>{p.t(names[k]["name"])}</span></label>' for k in p.shared["services_order"])
    chips += (f'<label class="chip"><input type="radio" name="service" value="other" aria-describedby="wz-service-err">'
              f'<span>{p.t(wz["other"])}</span></label>')
    when = "".join(
        f'<label class="chip"><input type="radio" name="when" value="{esc(k)}"{" checked" if k == "flexible" else ""}>'
        f'<span>{p.t(v)}</span></label>' for k, v in wz["when"].items())
    options = "".join(f'<option value="{esc(k)}">{p.t(names[k]["name"])}</option>' for k in p.shared["services_order"])
    endpoint = f"{p.functions_url}/lead" if p.functions_url else ""
    message_hint = p.t(fm["message_hint"])
    return (
        # two screens as two groups (system.css .g2): the wizard beside the phone it writes on, then the form
        '<section class="section g2" id="order" aria-labelledby="order-h">\n  <div class="wrap">\n'
        f'    <div class="group">{head(p, "order", o["h2"], o["lead"])}\n'
        '    <div class="grid order-grid">\n'
        f'      <form class="span-6 wizard" data-wizard data-js-only novalidate aria-label="{p.t(wz["label"])}">\n'
        f'        <fieldset class="wz-set"><legend>{p.t(wz["service_legend"])}</legend><div class="chips">{chips}</div>'
        f'{field_error("wz-service", wz["errors"]["service"], p)}</fieldset>\n'
        f'        <div class="field"><label for="wz-business">{p.t(wz["business_label"])}</label>'
        '<input id="wz-business" name="business" type="text" autocomplete="organization" maxlength="80" required aria-describedby="wz-business-err">'
        f'{field_error("wz-business", wz["errors"]["business"], p)}</div>\n'
        f'        <div class="field"><label for="wz-description">{p.t(wz["description_label"])}</label>'
        '<textarea id="wz-description" name="description" rows="2" maxlength="500" required aria-describedby="wz-description-err"></textarea>'
        f'{field_error("wz-description", wz["errors"]["description"], p)}</div>\n'
        f'        <fieldset class="wz-set"><legend>{p.t(wz["when_legend"])}</legend><div class="chips">{when}</div></fieldset>\n'
        f'        <div class="btn-row wz-send"><button class="btn btn--primary" type="submit" aria-describedby="wz-hint">{p.wa_mark()}{p.t(wz["send"])}{ARROW}</button>'
        f'<p class="t-small muted" id="wz-hint">{p.t(wz["hint"])}</p></div>\n'
        '      </form>\n'
        f'      <p class="span-6 order-nojs" data-nojs>{p.cta("btn btn--primary")}</p>\n'
        '      <div class="span-6 start-7 order-phone" data-visual aria-hidden="true">\n'
        '        <div class="phone" data-ui=""><div class="phone__head"><span class="phone__avatar"></span>'
        f'<b>{p.t(wz["phone_title"])}</b></div>'
        f'<div class="phone__chat"><p class="bub bub--me" data-wizard-preview>{p.t(wz["phone_empty"])}</p></div></div>\n'
        '      </div>\n'
        '    </div></div>\n'
        '    <div class="group"><div class="grid lead-grid">\n'
        f'      <div class="span-5 lead-text"><h3>{p.t(fm["h3"])}</h3><p>{p.t(fm["lead"])}</p></div>\n'
        f'      <form class="span-6 start-7 lead-form" action="mailto:{esc(p.shared["email"])}" method="post" enctype="text/plain" '
        f'data-lead data-endpoint="{esc(endpoint)}" data-sending="{p.t(fm["sending"])}" data-sent="{p.t(fm["sent"])}" '
        f'data-failed="{p.t(fm["failed"])}" novalidate>\n'
        '        <div class="field-row">'
        f'<div class="field"><label for="lf-name">{p.t(fm["name_label"])}</label>'
        f'<input id="lf-name" name="name" type="text" autocomplete="name" minlength="{limits["lead_name_min"]}" '
        f'maxlength="{limits["lead_name_max"]}" required aria-describedby="lf-name-err">{field_error("lf-name", fm["errors"]["name"], p)}</div>\n'
        f'        <div class="field"><label for="lf-contact">{p.t(fm["contact_label"])}</label>'
        '<input id="lf-contact" name="contact" type="text" autocomplete="email" inputmode="email" required aria-describedby="lf-contact-err">'
        f'{field_error("lf-contact", fm["errors"]["contact"], p)}</div></div>\n'
        f'        <div class="field"><label for="lf-service">{p.t(fm["service_label"])}</label>'
        f'<select id="lf-service" name="service" required aria-describedby="lf-service-err"><option value="">{p.t(fm["service_choose"])}</option>{options}</select>'
        f'{field_error("lf-service", fm["errors"]["service"], p)}</div>\n'
        f'        <div class="field"><label for="lf-message">{p.t(fm["message_label"])}</label>'
        f'<textarea id="lf-message" name="message" rows="3" maxlength="{limits["lead_message_max"]}" aria-describedby="lf-message-hint lf-message-err"></textarea>'
        f'<p class="t-small muted" id="lf-message-hint">{message_hint}</p>{field_error("lf-message", fm["errors"]["message"], p)}</div>\n'
        f'        <div class="hp" aria-hidden="true"><label for="lf-website">{p.t(fm["honeypot_label"])}</label>'
        '<input id="lf-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>\n'
        f'        <div class="btn-row"><button class="btn btn--secondary" type="submit">{p.t(fm["submit"])}</button></div>\n'
        '        <p class="form__status" role="status" data-form-status></p>\n'
        f'        <p class="t-small muted">{p.t(fm["privacy"])} <a class="link" href="{p.link(page="privacy")}">{p.t(fm["privacy_link"])}</a></p>\n'
        '      </form>\n'
        '    </div></div>\n'
        '  </div>\n</section>')


# the wall: Hero Parallax (21st.dev/@manuarora700/components/hero-parallax) rebuilt for GSAP in fx.js. Three
# rows of the studio's own products, lying askew and turned back, right themselves as the section comes up and
# slide apart with the scroll. Fourteen demos in fifteen frames: the one repeat sits rows apart.
# the gallery (#wall): the studio's desk, an endless plane of samples you drag in any direction (gallery.js
# wraps it, curves it at the edges and lets it glide). Five columns of four rows, every sample at least once,
# the repeats far apart; a card is the sample, its business's name and its kind in monospace.
GALLERY_COLS = 5
GALLERY = ("h_landing", "svc_flyer", "h_app", "svc_deck", "h_social",
           "svc_website", "h_automation", "s_pilates", "svc_bot", "svc_posts10",
           "svc_app", "h_flyer", "svc_landing", "svc_automation", "h_landing",
           "svc_deck", "s_pilates", "svc_bot", "svc_flyer", "svc_website")


def render_wall(p):
    w = p.c["wall"]
    def card(demo):
        kind = p.shared["demos"][demo]["type"]
        name = p.c["demos"][demo]["business"]
        return (f'<div class="gal__card" data-demo="{esc(demo)}"><div class="gal__shot" data-type="{esc(kind)}">{p.product(demo)}</div>'
                f'<p class="gal__meta"><span class="gal__name">{p.t(name)}</span><span class="gal__tag">{p.t(p.c["types"][kind])}</span></p></div>')
    return (
        '<section class="section gallery" id="wall" style="--h: 1; --hm: 1" aria-labelledby="wall-h">\n'
        f'  <div class="wrap gallery__head">{head(p, "wall", w["h2"], w["lead"])}'
        f'<div class="gallery__acts"><p class="gallery__hint" aria-hidden="true"><span class="gallery__hand"></span>{p.t(w["hint"])}</p>'
        # the full screen (sphere.js): shown only once the ball is drawn
        f'<button type="button" class="btn btn--secondary gallery__open" data-gallery-open>{p.t(w["open"])}</button></div></div>\n'
        f'  <button type="button" class="gallery__close" data-gallery-close hidden><span aria-hidden="true"></span>{p.t(w["close"])}</button>\n'
        # the samples are decoration here (the services section names and prices every kind): the plane is one
        # named stop for the keyboard, its cards hidden from screen readers
        f'  <div class="gal" data-gallery data-cols="{GALLERY_COLS}" tabindex="0" role="region" aria-label="{p.t(w["label"])}">'
        f'<div class="gal__plane" aria-hidden="true">{"".join(card(d) for d in GALLERY)}</div></div>\n'
        f'{render_dossier(p)}\n'
        '</section>')


# each kind of piece and the service that sells it (a set of posts is its own service)
DOSSIER_SERVICE = {"landing": "landing", "website": "website", "flyer": "flyer", "social": "flyer", "deck": "deck",
                   "app": "app", "automation": "automation", "chat": "bot"}


def gallery_tiles(p):
    """The pieces in the baked wall's order (site/img/gallery/tiles.json: tile i of the 4 x 4 picture is the
    i-th), then the fallback plane's own, so a click on either finds its page."""
    path = p.products.site_dir / "img" / "gallery" / "tiles.json"
    order = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []
    return list(dict.fromkeys([*order, *GALLERY]))


def dossier_sheet(p, tid):
    """One piece's page: the work large beside the business, the request, what the piece shows, what the
    order includes, its price and time, and a WhatsApp order that names the piece. Text the content already
    has, nothing new about anyone: a sample says it is one, a client's site links to itself."""
    w, svc = p.c["wall"], p.c["services"]
    real = next((x for x in p.shared["work"] if x["id"] == tid), None)
    def fact(label, body):
        return f'<div class="dossier__fact"><dt>{p.t(label)}</dt><dd>{body}</dd></div>'
    if real:
        words = p.c["work"]["items"][tid]
        kind, key, name = "website", "website", words["title"]
        work = (f'<img src="{p.base}assets/{esc(real["image"])}" alt="{p.t(words["alt"])}" loading="lazy" decoding="async">'
                if (p.products.site_dir / real["image"]).is_file() else "")
        tag, note = w["tag_client"], w["d_client_note"]
        lead = words["heading"]
        facts = fact(w["d_business"], p.t(words["short"]))
        if words.get("text"):
            facts += fact(w["d_inside"], p.t(words["text"]))
        live = (f'<a class="btn btn--secondary" href="{esc(real["url"])}" target="_blank" rel="noopener">{p.t(w["d_live"])}'
                '<span aria-hidden="true"> ↗</span></a>') if real.get("url") else ""
    else:
        look, words = p.shared["demos"][tid], p.c["demos"][tid]
        kind = look["type"]
        key = "posts10" if "posts10" in tid else DOSSIER_SERVICE[kind]
        name = words["business"]
        work = p.product(tid)
        tag, note, live = w["tag_sample"], w["d_sample_note"], ""
        lead = words.get("sub") or words.get("headline", "")
        facts = fact(w["d_brief"], f'<q>{p.t(words["brief"])}</q>')
        items = "".join(f'<li><b>{p.t(i["title"])}</b>{" " + p.t(i["text"]) if i.get("text") else ""}</li>'
                        for i in words.get("items", []))
        if items:
            facts += fact(w["d_inside"], f'<ul>{items}</ul>')
    item = svc["items"][key]
    facts += fact(w["d_includes"], p.t(item["includes"]))
    facts += fact(w["d_price"], f'<span class="dossier__price">{p.t(svc["from"]).replace("{price}", p.price(key))}</span>'
                                f'<span class="dossier__days">{p.t(item["delivery"])}</span>')
    service = p.c["types"][kind]
    message = w["d_wa"].replace("{business}", name).replace("{service}", service)
    return (
        f'<template data-dossier-item="{esc(tid)}"><article class="dossier__sheet">'
        f'<div class="dossier__work" data-type="{esc(kind)}"{" data-real" if real else ""}>{work}</div>'
        '<div class="dossier__text">'
        f'<p class="dossier__kicker"><span class="dossier__tag">{p.t(tag)}</span><span>{p.t(service)}</span></p>'
        f'<h2 class="dossier__title" id="dossier-title">{p.t(name)}</h2>'
        f'<p class="dossier__lead">{p.t(lead)}</p>'
        f'<dl class="dossier__facts">{facts}</dl>'
        '<div class="dossier__acts">'
        f'<a class="btn btn--primary" href="{p.wa(message)}" target="_blank" rel="noopener">{p.wa_mark()}{p.t(w["d_order"])}</a>'
        f'{live}<a class="btn btn--secondary" href="#hero-try" data-dossier-try>{p.t(w["d_try"])}</a></div>'
        f'<p class="dossier__note">{p.t(note)}</p>'
        '</div></article></template>')


def render_dossier(p):
    """The page a click on a gallery piece opens (dossier.js): a dialog that fades in over everything."""
    w = p.c["wall"]
    sheets = "".join(dossier_sheet(p, t) for t in gallery_tiles(p))
    arrow = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    return (
        '  <dialog class="dossier" data-dossier aria-labelledby="dossier-title">'
        '<div class="dossier__bar">'
        f'<button type="button" class="dossier__close" data-dossier-close autofocus><span aria-hidden="true"></span>{p.t(w["close"])}</button>'
        '<div class="dossier__steps">'
        f'<button type="button" class="dossier__step dossier__step--prev" data-dossier-step="-1" aria-label="{p.t(w["d_prev"])}">{arrow}</button>'
        f'<button type="button" class="dossier__step dossier__step--next" data-dossier-step="1" aria-label="{p.t(w["d_next"])}">{arrow}</button>'
        '</div></div>'
        f'<div class="dossier__body" data-dossier-body></div>{sheets}</dialog>')


# the zoom: Zoom Parallax (21st.dev/@shaban/components/zoom-parallax) rebuilt for GSAP in fx.js. Seven products
# held on one screen grow at seven speeds (4x to 9x) until the landing page in the middle fills the screen.
ZOOM_TILES = ("h_landing", "svc_website", "h_flyer", "svc_deck", "h_social", "h_app", "svc_bot")


def render_zoom(p):
    z = p.c["zoom"]
    tiles = "".join(
        f'<div class="zoom__tile zoom__tile--{i}"><div class="zoom__box" data-type="{esc(p.shared["demos"][d]["type"])}">'
        f'{p.product(d)}</div></div>' for i, d in enumerate(ZOOM_TILES))
    return (
        '<section class="section zoom" id="zoom" aria-labelledby="zoom-h">\n'
        f'  <div class="wrap zoom__head"><h2 id="zoom-h">{p.t(z["h2"])}</h2><p class="zoom__lead">{p.t(z["lead"])}</p></div>\n'
        f'  <div class="zoom__track"><div class="zoom__pin" aria-hidden="true">{tiles}</div></div>\n'
        '</section>')


# one idea a screen: the samples, the prices, the promise, real work, the three steps, questions, the order
# (the scene, the services reel, the close-up wall and the second preview box repeated what these say)
# (the client asked for the live-sites section to go: those sites are tiles in the gallery, with their own pages)
HOME_SECTIONS = (render_hero, render_wall, render_prices, render_statement, render_process, render_faq, render_order)


def render_statement_page(p):
    page = p.c["pages"][p.page]
    parts = [f'<section class="section legal" data-screen="free" aria-labelledby="legal-h">\n  <div class="wrap">\n'
             f'    <h1 id="legal-h">{p.t(page["h1"])}</h1>\n    <div class="legal__body">']
    for sec in page["sections"]:
        parts.append(f'      <h2>{p.t(sec["h2"])}</h2>')
        parts += [f"      <p>{p.t(b)}</p>" for b in sec.get("body", [])]
        if sec.get("list"):
            parts.append("      <ul>" + "".join(f"<li>{p.t(li)}</li>" for li in sec["list"]) + "</ul>")
    if p.page == "credits":
        parts += photo_credits(p, page)
    parts.append(f'      <p><a class="link" href="{p.link(page="home")}">{p.t(p.c["pages"]["back"])}</a></p>\n'
                 '    </div>\n  </div>\n</section>')
    return "\n".join(parts)


def photo_credits(p, page):
    """The credits page's list: every business photograph, its photographer, licence and source page."""
    rows = []
    for name, ph in sorted(p.products.photos.items(), key=lambda kv: kv[1]["subject"][p.lang]):
        rows.append(
            f'<li><b>{esc(ph["subject"][p.lang])}</b>. {p.t(page["by"])} <bdi>{esc(ph["by"])}</bdi> · '
            f'<a class="link" href="{esc(ph["licence_url"])}" rel="license noopener"><bdi>{esc(ph["licence"])}</bdi></a> · '
            f'<a class="link" href="{esc(ph["page"])}" rel="noopener">{p.t(page["source"])}</a></li>')
    return [f'      <h2>{p.t(page["list_h2"])}</h2>', '      <ul class="credits">' + "".join(rows) + "</ul>"]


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


def page_data(p):
    """What the page's scripts read: texts, limits, demo products, the WhatsApp number."""
    c, shared = p.c, p.shared
    demos = {}
    for key, look in shared["demos"].items():
        words = filled(c["demos"][key], c)
        icons = look.get("item_icons", [])
        for i, item in enumerate(words["items"]):
            item["icon"] = icons[i] if i < len(icons) else look["icon"]
        demos[key] = {k: v for k, v in look.items() if k != "item_icons"}
        demos[key].update(words, lang=p.lang)
    data = {
        "lang": p.lang,
        "brand": shared["brand"],
        "whatsapp": shared["whatsapp"],
        "functionsUrl": p.functions_url,
        "limits": shared["limits"],
        "icons": shared["icons"],
        "services": [{"id": k, "name": fill(c["services"]["items"][k]["name"], c), "price": p.price(k)}
                     for k in shared["services_order"]],
        "text": filled({k: c[k] for k in ("a11y", "preview", "order", "wa", "types", "how")}, c),
        "demos": demos,
        "sceneDemo": shared["scene_demo"],
        "iconSprite": f"{p.base}assets/icons.svg",
        # the live preview shows a business's photograph only by a name on this list
        "photos": sorted(p.products.photos),
        "photoDir": f"{p.base}{PHOTO_DIR}/",
        "photoSizes": PHOTO_SIZES,
        # the basic preview answers in the visitor's language, which may not be the page's
        "basic": c["_basic_all"],
        "basicIcons": shared["basic_icons"],
        "previewKinds": f"{p.base}assets/preview-kinds.json",
    }
    return f'<script type="application/json" id="site-data">{script_json(data)}</script>'


def head_home(p):
    b = p.base
    return "\n".join([
        "<script>document.documentElement.classList.add('js')</script>",
        # the entrance: once a session, never under reduced motion or saved data, unless the address asks for
        # it (?intro); a test that wants the page at once keeps 'mo-intro' in its session (tests/e2e/fixtures.mjs);
        # the gate's inline loader (GATE_LOADER) runs it. A browser that refuses storage still gets the gate.
        "<script>(function(){try{var d=document.documentElement,c=navigator.connection,seen=false,force=/[?&]intro\\b/.test(location.search);"
        "try{seen=!!sessionStorage.getItem('mo-intro')}catch(e){}"
        "if(!force&&(seen||matchMedia('(prefers-reduced-motion: reduce)').matches||(c&&c.saveData)))return;"
        "d.classList.add('intro-on')}catch(e){}})()</script>",
        "<script>document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)</script>",
        f'<link rel="modulepreload" href="{b}assets/kit/moments/moments.js">',
        f'<link rel="modulepreload" href="{b}assets/kit/moments/lib.js">',
        f'<link rel="modulepreload" href="{b}assets/kit/moments/liquid-type/moment.js">',
        "<script>document.documentElement.classList.add('sc-js');setTimeout(()=>document.documentElement.classList.add('sc-safe'),2500)</script>",
        f'<link rel="stylesheet" href="{b}assets/kit/scenes/scenes.css">',
        f'<link rel="stylesheet" href="{b}assets/kit/scenes/product-assembles-into-its-action/scene.css">',
        f'<link rel="stylesheet" href="{b}assets/kit/components/fx-prompt/component.css">',
        f'<link rel="stylesheet" href="{b}assets/fx.css">',
    ])


def scripts_home(p):
    b = p.base
    return "\n".join([
        f'<script type="module" src="{b}assets/kit/scenes/scenes.js"></script>',
        f'<script src="{b}assets/vendor/gsap.min.js" defer></script>',
        f'<script src="{b}assets/vendor/ScrollTrigger.min.js" defer></script>',
        f'<script src="{b}assets/vendor/SplitText.min.js" defer></script>',
        f'<script type="module" src="{b}assets/app.js"></script>',
        f'<script type="module" src="{b}assets/fx.js"></script>',
        '<script type="module">',
        f"  import init from '{b or './'}assets/kit/components/fx-prompt/component.js';",
        "  const root = document.querySelector('.cx-prompt');",
        "  if (root) init(root);",
        "</script>",
    ])


# ---------------------------------------------------------------- one page

LEFTOVER = re.compile(r"\{[a-z_]+(?::[a-z0-9_]+)?\}")
DATA_SCRIPT = re.compile(r'<script type="application/json" id="site-data">.*?</script>', re.S)


def render_page(template, c, page, site_url, functions_url, products):
    p = Page(c, page, site_url, functions_url, products)
    meta = c["meta"] if p.home else c["pages"][page]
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
        "display_font": FONT_PRELOAD.get(p.lang, FONT_PRELOAD_DEFAULT),
    }
    blocks = {
        "alternates": render_alternates(p),
        "head_home": head_home(p) if p.home else "<script>document.documentElement.classList.add('js')</script>",
        "rtl_css": f'<link rel="stylesheet" href="{p.base}assets/rtl.css">' if values["dir"] == "rtl" else "",
        "ld": structured_data(p) if p.home else "",
        "nav": (render_intro(p) if p.home else "") + render_nav(p),
        "main": "\n".join(fn(p) for fn in HOME_SECTIONS) if p.home else render_statement_page(p),
        "footer": render_footer(p),
        "data": page_data(p) if p.home else "",
        "scripts": scripts_home(p) if p.home else "",
    }
    out = re.sub(r"\{\{(\w+)\}\}", lambda m: esc(values[m.group(1)]), template)
    out = re.sub(r"<!--@(\w+)-->", lambda m: blocks[m.group(1)], out)
    left = LEFTOVER.findall(DATA_SCRIPT.sub("", out))
    if left:
        raise BuildError(f"{p.lang} {page}: tokens left on the page: {', '.join(sorted(set(left)))}")
    return p.path, out
