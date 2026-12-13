"""Content: the JSON files, the build tokens and the prices.

load_language() reads content/<lang>.json with content/shared.json; fill() replaces the build tokens
({price:landing}, {days:landing}, {brand}, {year}, the limits, the retention periods and the dates) in
one string and leaves the runtime tokens ({count}, {name}...) for the browser.
"""
import datetime
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
CONTENT = ROOT / "content"
SITE = ROOT / "site"

# Tokens the browser fills in (wizard, counters, labels); the build leaves them as they are.
RUNTIME_TOKENS = {"count", "n", "total", "name", "service", "business", "description", "when", "prompt", "contact", "message"}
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


def filled(node, c):
    """A content subtree with every build token filled (runtime tokens stay)."""
    if isinstance(node, dict):
        return {k: filled(v, c) for k, v in node.items() if not k.startswith("_")}
    if isinstance(node, list):
        return [filled(v, c) for v in node]
    if isinstance(node, str):
        return fill(node, c)
    return node


class BuildError(Exception):
    """The build stops; the message says what to fix."""
