"""Tests for build.py: the content checks, the link helpers, the folder guard,
and a full build into a temporary folder, read back as HTML.

Run: python3 -m unittest discover -s tests/build -v
"""
import copy
import html.parser
import pathlib
import re
import sys
import tempfile
import unittest
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

import build  # noqa: E402


class Page(html.parser.HTMLParser):
    """The tags of one built page, with their attributes."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.text = []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag in ("script", "style"):
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._skip:
            self._skip -= 1

    def handle_data(self, data):
        if not self._skip:
            self.text.append(data)

    def find(self, tag):
        return [a for t, a in self.tags if t == tag]


def parse(path):
    p = Page()
    p.feed(path.read_text(encoding="utf-8"))
    return p


def strings(node):
    if isinstance(node, dict):
        for v in node.values():
            yield from strings(v)
    elif isinstance(node, list):
        for v in node:
            yield from strings(v)
    elif isinstance(node, str):
        yield node


class ContentTest(unittest.TestCase):
    def setUp(self):
        self.shared, self.langs = build.load()

    def test_real_content_passes_every_check(self):
        self.assertEqual(build.check(self.shared, self.langs), [])

    def test_three_languages_hebrew_first(self):
        self.assertEqual(self.shared["languages"][0], "he")
        self.assertEqual(self.shared["default"], "he")
        self.assertEqual(sorted(self.shared["languages"]), ["en", "es", "he"])

    def test_a_key_missing_in_one_language_is_reported(self):
        langs = copy.deepcopy(self.langs)
        del langs["es"]["hero"]["h1"]
        problems = build.check(self.shared, langs)
        self.assertTrue(any(p.startswith("es: missing") and "hero/h1" in p for p in problems), problems)

    def test_inline_html_allows_strong_and_assumed_spans_only(self):
        langs = copy.deepcopy(self.langs)
        langs["en"]["hero"]["lead_html"] = 'Rides <a href="x">here</a>'
        self.assertTrue(build.check_inline_html(langs))
        langs["en"]["hero"]["lead_html"] = "Rides <strong>daily</strong> <span data-assumed>9:00</span>"
        self.assertEqual(build.check_inline_html(langs), [])

    def test_ride_list_must_match_shared_rides(self):
        langs = copy.deepcopy(self.langs)
        langs["he"]["rides"]["items"].pop(next(iter(langs["he"]["rides"]["items"])))
        self.assertTrue(any("rides/items" in p for p in build.check(self.shared, langs)))

    def test_long_hero_headline_is_refused(self):
        langs = copy.deepcopy(self.langs)
        langs["en"]["hero"]["h1"] = "x" * 41
        self.assertTrue(any("hero/h1" in p for p in build.check(self.shared, langs)))

    def test_no_em_or_en_dash_in_any_copy(self):
        for lang, c in self.langs.items():
            for s in strings(c):
                self.assertNotIn("\u2014", s, f"{lang}: {s}")
                self.assertNotIn("\u2013", s, f"{lang}: {s}")

    def test_each_rides_word_must_be_in_the_headline(self):
        langs = copy.deepcopy(self.langs)
        langs["es"]["hero"]["marks"]["tube"] = "tubo"
        self.assertTrue(any("hero/marks/tube" in p for p in build.check(self.shared, langs)))
        langs = copy.deepcopy(self.langs)
        del langs["en"]["hero"]["marks"]["wake"]
        self.assertTrue(any("hero/marks" in p for p in build.check(self.shared, langs)))

    def test_lane_places_six_riders(self):
        self.assertEqual(len(self.shared["lane"]["riders"]), 6)


class HelperTest(unittest.TestCase):
    def setUp(self):
        self.shared, _ = build.load()

    def test_default_language_lives_at_the_root(self):
        self.assertEqual(build.lang_dir(self.shared, "he"), "")
        self.assertEqual(build.lang_dir(self.shared, "en"), "en/")

    def test_relative_links_between_languages(self):
        self.assertEqual(build.rel_link(self.shared, "he", "en"), "en/index.html")
        self.assertEqual(build.rel_link(self.shared, "en", "he"), "../index.html")
        self.assertEqual(build.rel_link(self.shared, "es", "en", "privacy"), "../en/privacy.html")

    def test_absolute_urls(self):
        site = self.shared["site_url"]
        self.assertEqual(build.abs_url(self.shared, "he"), site)
        self.assertEqual(build.abs_url(self.shared, "es", "credits"), site + "es/credits.html")

    def test_whatsapp_link_encodes_the_message(self):
        url = build.whatsapp_link(self.shared, "שלום & hola")
        self.assertTrue(url.startswith(f"https://wa.me/{self.shared['whatsapp']}?text="))
        self.assertEqual(urllib.parse.unquote(url.split("?text=")[1]), "שלום & hola")
        self.assertNotIn(" ", url)

    def test_esc_quotes_attributes(self):
        self.assertEqual(build.esc('a"<b>'), "a&quot;&lt;b&gt;")


class FolderGuardTest(unittest.TestCase):
    def test_refuses_project_home_and_filesystem_root(self):
        for p in (build.ROOT, pathlib.Path.home(), pathlib.Path("/")):
            self.assertFalse(build.safe_to_replace(p), p)

    def test_refuses_a_folder_it_did_not_make(self):
        with tempfile.TemporaryDirectory() as t:
            (pathlib.Path(t) / "keep.txt").write_text("mine")
            self.assertFalse(build.safe_to_replace(t))

    def test_accepts_missing_empty_and_marked_folders(self):
        with tempfile.TemporaryDirectory() as t:
            t = pathlib.Path(t)
            self.assertTrue(build.safe_to_replace(t / "new"))
            self.assertTrue(build.safe_to_replace(t))
            (t / "old.html").write_text("x")
            (t / build.MARKER).write_text("x")
            self.assertTrue(build.safe_to_replace(t))

    def test_build_refuses_to_wipe_a_foreign_folder(self):
        with tempfile.TemporaryDirectory() as t:
            (pathlib.Path(t) / "keep.txt").write_text("mine")
            with self.assertRaises(build.BuildError):
                build.build(t)
            self.assertTrue((pathlib.Path(t) / "keep.txt").exists())


class BuiltSiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.out = pathlib.Path(cls.tmp.name) / "dist"
        cls.written = build.build(cls.out)
        cls.shared, cls.langs = build.load()
        cls.pages = sorted(cls.out.rglob("*.html"))

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def home(self, lang):
        return self.out / build.lang_dir(self.shared, lang) / "index.html"

    def test_every_page_is_written(self):
        expected = {self.home(l) for l in self.shared["languages"]}
        expected |= {self.out / build.lang_dir(self.shared, l) / f"{p}.html"
                     for l in self.shared["languages"] for p in build.PAGES}
        self.assertEqual(set(self.written), expected)
        for name in ("404.html", "sitemap.xml", "robots.txt", build.MARKER, "assets/sc/scrollcraft.js"):
            self.assertTrue((self.out / name).is_file(), name)

    def test_language_and_direction(self):
        for lang in self.shared["languages"]:
            for path in [self.home(lang)] + [self.out / build.lang_dir(self.shared, lang) / f"{p}.html" for p in build.PAGES]:
                attrs = parse(path).find("html")[0]
                self.assertEqual(attrs.get("lang"), lang, path)
                self.assertEqual(attrs.get("dir"), "rtl" if lang == "he" else "ltr", path)

    def test_one_h1_per_page(self):
        for path in self.pages:
            self.assertEqual(len(parse(path).find("h1")), 1, path)

    def test_every_local_link_and_picture_exists(self):
        for path in self.pages:
            page = parse(path)
            refs = []
            for tag, attrs in page.tags:
                for key in ("href", "src"):
                    if key in attrs:
                        refs.append(attrs[key])
                for key in ("srcset", "imagesrcset"):
                    if key in attrs:
                        refs += [part.strip().split(" ")[0] for part in attrs[key].split(",")]
            for ref in refs:
                if not ref or ref.startswith(("http:", "https:", "mailto:", "#", "data:")):
                    continue
                target = ref.split("#")[0].split("?")[0]
                resolved = (self.out / target.lstrip("/")) if target.startswith("/") else (path.parent / target)
                self.assertTrue(resolved.resolve().is_file(), f"{path.relative_to(self.out)} -> {ref}")

    def test_every_in_page_anchor_has_its_target(self):
        for path in self.pages:
            page = parse(path)
            ids = {a["id"] for _, a in page.tags if "id" in a}
            for _, attrs in page.tags:
                href = attrs.get("href", "")
                if href.startswith("#") and len(href) > 1:
                    self.assertIn(href[1:], ids, f"{path.relative_to(self.out)} -> {href}")

    def test_every_picture_has_alt_text_or_is_hidden(self):
        for path in self.pages:
            for attrs in parse(path).find("img"):
                self.assertIn("alt", attrs, f"{path.relative_to(self.out)}: {attrs.get('src')}")

    def test_language_switch_points_at_the_same_page(self):
        for lang in self.shared["languages"]:
            for page in ("index",) + build.PAGES:
                path = self.out / build.lang_dir(self.shared, lang) / build.page_file(page)
                hrefs = {a.get("hreflang"): a["href"] for a in parse(path).find("a") if a.get("hreflang")}
                for other in self.shared["languages"]:
                    if other != lang:
                        self.assertEqual(hrefs.get(other), build.rel_link(self.shared, lang, other, page), path)

    def test_booking_form_never_puts_personal_input_in_a_url(self):
        for lang in self.shared["languages"]:
            forms = parse(self.home(lang)).find("form")
            self.assertEqual(len(forms), 1)
            form = forms[0]
            self.assertNotIn("action", form)
            self.assertNotEqual(form.get("method", "").lower(), "get")
            self.assertEqual(form.get("data-wa"), str(self.shared["whatsapp"]))

    def test_submit_waits_for_script(self):
        for lang in self.shared["languages"]:
            buttons = [a for a in parse(self.home(lang)).find("button") if a.get("type") == "submit"]
            self.assertEqual(len(buttons), 1)
            self.assertIn("disabled", buttons[0])

    def test_assumed_prices_are_marked(self):
        text = self.home("en").read_text(encoding="utf-8")
        for ride in self.shared["rides"]:
            self.assertIn(f"${ride['price']}", text, ride["id"])
        self.assertIn("data-assumed", text)

    def test_no_dash_in_visible_text(self):
        for path in self.pages:
            visible = "".join(parse(path).text)
            self.assertNotIn("\u2014", visible, path)
            self.assertNotIn("\u2013", visible, path)

    def test_hero_has_three_rides_a_marked_headline_and_a_hidden_pause(self):
        for lang in self.shared["languages"]:
            raw = self.home(lang).read_text(encoding="utf-8")
            page = parse(self.home(lang))
            rides = [a.get("data-ride") for t, a in page.tags if t == "div" and "ride-fig" in a.get("class", "").split()]
            self.assertEqual(rides, ["wake", "tube", "banana"], lang)
            h = self.langs[lang]["hero"]
            h1 = raw[raw.index('<h1 id="hero-h">'):raw.index("</h1>", raw.index('<h1 id="hero-h">'))]
            for key, word in h["marks"].items():
                self.assertIn(f'<span class="hero__mark" data-ride="{key}">{word}</span>', h1, lang)
            # the words read the same with the marks taken out
            self.assertEqual(re.sub(r"<[^>]+>", "", h1), h["h1"], lang)
            pause = [a for t, a in page.tags if t == "button" and "hero__pause" in a.get("class", "")]
            self.assertEqual(len(pause), 1, lang)
            self.assertIn("hidden", pause[0], "the pause button shows only once the script runs")
            self.assertEqual(pause[0].get("data-pause"), h["pause"])
            self.assertEqual(pause[0].get("data-play"), h["play"])

    def test_every_photograph_used_is_credited(self):
        credits = (self.out / build.lang_dir(self.shared, "en") / "credits.html").read_text(encoding="utf-8")
        for key, ph in self.shared["photos"].items():
            self.assertIn(ph["page"].replace("&", "&amp;"), credits, key)

    def test_sitemap_lists_every_page_once(self):
        sitemap = (self.out / "sitemap.xml").read_text(encoding="utf-8")
        for lang in self.shared["languages"]:
            for page in ("index",) + build.PAGES:
                url = build.abs_url(self.shared, lang, page)
                self.assertEqual(sitemap.count(f"<loc>{url}</loc>"), 1, url)


if __name__ == "__main__":
    unittest.main()
