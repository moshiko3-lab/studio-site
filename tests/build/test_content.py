"""Content loading and token filling, shared by build.py and tools/content_md.py."""
import json
import pathlib
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

import build  # noqa: E402


def write_content(folder, shared, langs):
    folder = pathlib.Path(folder)
    (folder / "shared.json").write_text(json.dumps(shared), encoding="utf-8")
    for lang, data in langs.items():
        (folder / f"{lang}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return folder


SHARED = {
    "brand": "Marea.Digital",
    "languages": ["he", "en"],
    "prices": {"landing": 490, "website": 1200},
    "limits": {"preview_min_chars": 3, "preview_max_chars": 300, "previews_per_hour": 3,
               "lead_name_min": 2, "lead_name_max": 80, "lead_message_max": 1000, "leads_per_hour": 5},
    "retention": {"leads_months": 24, "previews_days": 90},
    "accessibility_checked": "2026-12",
    "privacy_updated": "2026-11",
}
LANG = {"services": {"items": {"landing": {"delivery": "3–5 working days"}, "website": {"delivery": "7–10 working days"}}}}


class FormatPrice(unittest.TestCase):
    def test_thousands_get_a_comma_and_a_dollar_sign(self):
        self.assertEqual(build.format_price(1200), "$1,200")
        self.assertEqual(build.format_price(3500), "$3,500")

    def test_small_prices_stay_plain(self):
        self.assertEqual(build.format_price(59), "$59")


class LoadLanguage(unittest.TestCase):
    def test_shared_prices_apply_unless_the_language_overrides_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            es = dict(LANG, prices={"website": 900})
            folder = write_content(tmp, SHARED, {"he": LANG, "en": es})
            self.assertEqual(build.load_language("he", folder)["_prices"]["website"], 1200)
            en = build.load_language("en", folder)
            self.assertEqual(en["_prices"]["website"], 900)
            self.assertEqual(en["_prices"]["landing"], 490)

    def test_the_language_keeps_its_code_and_the_shared_data(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = write_content(tmp, SHARED, {"he": LANG, "en": LANG})
            c = build.load_language("en", folder)
            self.assertEqual(c["_lang"], "en")
            self.assertEqual(c["_shared"]["brand"], "Marea.Digital")


class Fill(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        folder = write_content(self.tmp.name, SHARED, {"he": LANG, "en": LANG})
        self.en = build.load_language("en", folder)
        self.he = build.load_language("he", folder)

    def tearDown(self):
        self.tmp.cleanup()

    def test_prices_days_and_brand(self):
        text = "{brand}: landing page from {price:landing}, ready in {days:landing}"
        self.assertEqual(build.fill(text, self.en), "Marea.Digital: landing page from $490, ready in 3–5 working days")

    def test_limits_and_retention(self):
        text = "{preview_min}-{preview_max}, {previews_per_hour}/h, {lead_name_min}, {lead_message_max}, {leads_months}, {previews_days}"
        self.assertEqual(build.fill(text, self.en), "3-300, 3/h, 2, 1000, 24, 90")

    def test_runtime_tokens_stay_for_the_browser(self):
        self.assertEqual(build.fill("{count} of {preview_max}", self.en), "{count} of 300")
        self.assertEqual(build.fill("Service: {service}", self.en), "Service: {service}")

    def test_a_card_template_keeps_its_price_slot(self):
        self.assertEqual(build.fill("from {price}", self.en), "from {price}")

    def test_an_unknown_token_is_an_error(self):
        with self.assertRaises(ValueError):
            build.fill("from {price:nothing}", self.en)
        with self.assertRaises(ValueError):
            build.fill("{brnad}", self.en)

    def test_months_are_written_in_the_page_language(self):
        self.assertEqual(build.fill("{accessibility_checked}", self.en), "December 2026")
        self.assertEqual(build.fill("{privacy_updated}", self.he), "נובמבר 2026")

    def test_the_year_is_this_year(self):
        import datetime
        self.assertEqual(build.fill("{year}", self.en), str(datetime.date.today().year))


if __name__ == "__main__":
    unittest.main()
