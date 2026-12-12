"""build.py: the ten checks from the plan (task 2.2)."""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

import build  # noqa: E402

SITE_URL = "https://example.test/studio/"
WORK_IMAGES = ("romy", "shokogi", "manager")


class Tags(HTMLParser):
    """Collects every start tag with its attributes."""

    def __init__(self):
        super().__init__()
        self.tags = []
        self._in_ld = False
        self.ld = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        self._in_ld = tag == "script" and a.get("type") == "application/ld+json"

    def handle_data(self, data):
        if self._in_ld:
            self.ld.append(data)

    def handle_endtag(self, tag):
        if tag == "script":
            self._in_ld = False

    def find(self, tag, **want):
        return [a for t, a in self.tags if t == tag and all(a.get(k) == v for k, v in want.items())]


def parse(path):
    p = Tags()
    p.feed(pathlib.Path(path).read_text(encoding="utf-8"))
    return p


def make_site(tmp):
    """A copy of site/ with stand-in portfolio files, so a build can finish."""
    site = pathlib.Path(tmp) / "site"
    shutil.copytree(ROOT / "site", site, ignore=shutil.ignore_patterns("portfolio"))
    (site / "portfolio").mkdir()
    for name in WORK_IMAGES:
        (site / "portfolio" / f"{name}.webp").write_bytes(b"RIFF0000WEBP")
    return site


def copy_content(tmp):
    content = pathlib.Path(tmp) / "content"
    shutil.copytree(ROOT / "content", content, ignore=shutil.ignore_patterns("*.md"))
    return content


def edit_json(path, fn):
    data = json.loads(path.read_text(encoding="utf-8"))
    fn(data)
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


class BuiltSite(unittest.TestCase):
    """One build of the real content, read by the checks below."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.out = pathlib.Path(cls.tmp.name) / "dist"
        cls.warnings = build.build(cls.out, site_dir=make_site(cls.tmp.name), site_url=SITE_URL)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    # 3
    def test_three_home_pages_with_language_and_direction(self):
        for rel, lang, direction in (("index.html", "he", "rtl"), ("en/index.html", "en", "ltr"), ("es/index.html", "es", "ltr")):
            html = parse(self.out / rel).find("html")[0]
            self.assertEqual((html.get("lang"), html.get("dir")), (lang, direction), rel)

    # 4
    def test_canonical_hreflang_and_share_image(self):
        homes = {"he": SITE_URL, "en": SITE_URL + "en/", "es": SITE_URL + "es/"}
        for lang, rel in (("he", "index.html"), ("en", "en/index.html"), ("es", "es/index.html")):
            page = parse(self.out / rel)
            self.assertEqual(page.find("link", rel="canonical")[0]["href"], homes[lang], rel)
            alternates = {a["hreflang"]: a["href"] for a in page.find("link", rel="alternate") if "hreflang" in a}
            self.assertEqual(alternates, dict(homes, **{"x-default": homes["he"]}), rel)
            self.assertEqual(page.find("meta", property="og:image")[0]["content"], f"{SITE_URL}assets/og-{lang}.png", rel)

    def test_statement_pages_point_at_their_own_language_versions(self):
        page = parse(self.out / "en/privacy/index.html")
        self.assertEqual(page.find("link", rel="canonical")[0]["href"], SITE_URL + "en/privacy/")
        alternates = {a["hreflang"]: a["href"] for a in page.find("link", rel="alternate") if "hreflang" in a}
        self.assertEqual(alternates["he"], SITE_URL + "privacy/")

    # 5
    def test_prices_are_dollars_with_a_thousands_comma(self):
        for rel in ("index.html", "en/index.html", "es/index.html"):
            text = (self.out / rel).read_text(encoding="utf-8")
            self.assertIn("$1,200", text, rel)
            self.assertIn("$3,500", text, rel)
            self.assertIn("$59", text, rel)

    # 6
    def test_internal_links_are_relative_to_the_page(self):
        en = parse(self.out / "en/index.html")
        switch = {a.get("hreflang"): a["href"] for a in en.find("a") if a.get("hreflang")}
        self.assertEqual(switch, {"he": "../", "en": "./", "es": "../es/"})
        css = [a["href"] for a in en.find("link", rel="stylesheet")]
        self.assertTrue(css and all(h.startswith("../assets/") for h in css), css)
        deep = parse(self.out / "en/privacy/index.html")
        self.assertTrue(all(a["href"].startswith("../../assets/") for a in deep.find("link", rel="stylesheet")))
        home = parse(self.out / "index.html")
        self.assertTrue(all(a["href"].startswith("assets/") for a in home.find("link", rel="stylesheet")))
        for page in (en, deep, home):
            for tag, attrs in page.tags:
                for key in ("href", "src"):
                    value = attrs.get(key) or ""
                    self.assertFalse(value.startswith("/") and not value.startswith("//"), f"{tag} {key}={value}")

    def test_the_site_folder_is_copied_to_assets(self):
        self.assertTrue((self.out / "assets/kit/system.css").is_file())
        self.assertTrue((self.out / "assets/rtl.css").is_file())
        self.assertTrue((self.out / "assets/portfolio/romy.webp").is_file())
        self.assertFalse((self.out / "assets/template.html").exists())

    # 9
    def test_sitemap_lists_nine_pages_and_robots_points_to_it(self):
        sitemap = (self.out / "sitemap.xml").read_text(encoding="utf-8")
        locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
        self.assertEqual(len(locs), 9)
        self.assertEqual(len(set(locs)), 9)
        self.assertIn(SITE_URL + "es/accessibility/", locs)
        self.assertTrue(all(loc.startswith(SITE_URL) for loc in locs))
        robots = (self.out / "robots.txt").read_text(encoding="utf-8")
        self.assertIn(f"Sitemap: {SITE_URL}sitemap.xml", robots)

    # 10
    def test_structured_data_is_a_professional_service(self):
        for lang, rel in (("he", "index.html"), ("en", "en/index.html")):
            page = parse(self.out / rel)
            self.assertEqual(len(page.ld), 1, rel)
            data = json.loads(page.ld[0])
            self.assertEqual(data["@type"], "ProfessionalService")
            self.assertEqual(data["name"], "Abraka")
            self.assertEqual(data["inLanguage"], lang)
            offers = data["makesOffer"]
            self.assertEqual(len(offers), 8)
            self.assertEqual(offers[0]["priceSpecification"]["priceCurrency"], "USD")

    # 8 (the real content carries the demo number)
    def test_the_demo_whatsapp_number_is_a_warning_only(self):
        self.assertTrue(any("WhatsApp" in w and "demo" in w for w in self.warnings), self.warnings)
        self.assertTrue((self.out / "index.html").is_file())


class BuildFailures(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        self.content = copy_content(self.tmp.name)
        self.site = make_site(self.tmp.name)
        self.out = self.root / "dist"

    def tearDown(self):
        self.tmp.cleanup()

    # 1
    def test_a_missing_key_stops_the_build_with_a_list(self):
        edit_json(self.content / "en.json", lambda d: d["hero"].pop("h1"))
        edit_json(self.content / "es.json", lambda d: d["faq"]["items"].pop())
        run = subprocess.run(
            [sys.executable, str(ROOT / "build.py"), "--content", str(self.content), "--site", str(self.site),
             "--out", str(self.out)], capture_output=True, text=True)
        self.assertEqual(run.returncode, 1, run.stdout + run.stderr)
        self.assertIn("en: hero/h1", run.stderr)
        self.assertIn("es: faq/items", run.stderr)
        self.assertFalse((self.out / "index.html").exists())

    # 2
    def test_markup_in_the_content_is_escaped(self):
        edit_json(self.content / "he.json", lambda d: d["hero"].__setitem__("h1", "<script>alert(1)</script>"))
        build.build(self.out, content_dir=self.content, site_dir=self.site, site_url=SITE_URL)
        text = (self.out / "index.html").read_text(encoding="utf-8")
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", text)
        self.assertNotIn("<script>alert(1)", text)

    # 5 (override)
    def test_a_language_can_override_a_price(self):
        edit_json(self.content / "es.json", lambda d: d.__setitem__("prices", {"website": 900}))
        build.build(self.out, content_dir=self.content, site_dir=self.site, site_url=SITE_URL)
        es = (self.out / "es/index.html").read_text(encoding="utf-8")
        self.assertIn("$900", es)
        self.assertNotIn("$1,200", es)
        self.assertIn("$1,200", (self.out / "en/index.html").read_text(encoding="utf-8"))

    # 7
    def test_a_missing_portfolio_image_stops_the_build(self):
        (self.site / "portfolio" / "shokogi.webp").unlink()
        with self.assertRaises(build.BuildError) as caught:
            build.build(self.out, content_dir=self.content, site_dir=self.site, site_url=SITE_URL)
        self.assertIn("portfolio/shokogi.webp", str(caught.exception))

    # 8 (no warning once the number is real)
    def test_a_real_whatsapp_number_gives_no_warning(self):
        edit_json(self.content / "shared.json", lambda d: d.update(whatsapp="972500000000", whatsapp_is_demo=False))
        warnings = build.build(self.out, content_dir=self.content, site_dir=self.site, site_url=SITE_URL)
        self.assertFalse(any("WhatsApp" in w and "demo" in w for w in warnings), warnings)


if __name__ == "__main__":
    unittest.main()
