#!/usr/bin/env python3
"""Render a language's page copy as Markdown, so copy-lint can read it.

    python3 tools/content_md.py en            -> content/en.md (the home page)
    python3 tools/content_md.py en --pages    -> content/en-pages.md (accessibility, privacy)

Only the words a visitor reads as page copy go in: headings, lines, buttons, labels and
messages. The UI mocks (demo products, the scene's screen, the process windows) are left
out, as copy-lint leaves out [data-ui] parts on the page.
"""
import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from build import fill, load_language  # noqa: E402


def home(c, f):
    out = ["Voice: " + c["_voice"], ""]
    out += ["## Meta", f(c["meta"]["title"]), f(c["meta"]["description"]), ""]
    n = c["nav"]
    out += ["## Nav", " · ".join([n["how"], n["services"], n["work"], n["preview"], n["faq"], n["order"]]), n["cta"], ""]
    h = c["hero"]
    out += ["## Hero", f(h["fact"]), "# " + f(h["h1"]), f(h["sub"]), n["cta"], h["cta_secondary"], ""]
    w = c["how"]
    out += ["### " + w["h2"]] + ["- " + s for s in w["steps"]] + [w["close"], w["screen"]["action"], ""]
    s = c["services"]
    out += ["### " + s["h2"], f(s["lead"])]
    for key, item in s["items"].items():
        price = f(s["from"].replace("{price}", "{price:%s}" % key))
        extra = " " + s["monthly"] if key == "bot" else ""
        out += ["#### " + item["name"], item["includes"], s["delivery_label"] + ": " + item["delivery"], price + extra]
    out += [""]
    st = c["statement"]
    out += ["### " + st["h2"], st["lead"], ""]
    wk = c["work"]
    out += ["### " + wk["h2"], wk["lead"]]
    for item in wk["items"].values():
        out += ["#### " + item["title"], item["text"]]
    out += [""]
    p = c["preview"]
    out += ["### " + p["h2"], p["lead"], p["label"], p["placeholder"], p["ideas_label"]]
    out += ["- " + i for i in p["ideas"]]
    out += [p["submit"], p["order"], p["retry"], p["disclaimer"], f(p["basic"]), f(p["limit"]),
            f(p["too_short"]), f(p["too_long"]), p["nojs"], ""]
    pr = c["process"]
    out += ["### " + pr["h2"]]
    for step in pr["steps"]:
        out += ["#### " + step["title"], f(step["text"])]
    out += [""]
    q = c["faq"]
    out += ["## FAQ", "### " + q["h2"]]
    for item in q["items"]:
        out += ["#### " + item["q"], f(item["a"])]
    out += [""]
    o = c["order"]
    wz, fm = o["wizard"], o["form"]
    out += ["### " + o["h2"], o["lead"], wz["service_legend"], wz["other"], wz["business_label"],
            wz["description_label"], wz["when_legend"], " · ".join(wz["when"].values()), wz["send"], wz["hint"],
            wz["phone_empty"]] + list(wz["errors"].values())
    out += ["#### " + fm["h3"], fm["lead"], fm["name_label"], fm["contact_label"], fm["service_label"],
            fm["message_label"], f(fm["message_hint"]), fm["submit"], fm["sent"], fm["failed"],
            fm["privacy"] + " " + fm["privacy_link"]] + [f(e) for e in fm["errors"].values()]
    out += [""]
    cl = c["close"]
    out += ["### " + f(cl["h2"]), f(cl["lead"]), n["cta"], ""]
    ft = c["footer"]
    out += ["## Footer", f(ft["line"]), ft["email"], ft["accessibility"] + " · " + ft["privacy"], f(ft["rights"]), ""]
    return out


def pages(c, f):
    out = ["Voice: " + c["_voice"], ""]
    for key in ("accessibility", "privacy"):
        page = c["pages"][key]
        out += ["## Meta", f(page["title"]), f(page["description"]), "# " + page["h1"]]
        for sec in page["sections"]:
            out += ["### " + sec["h2"]]
            out += [f(b) for b in sec.get("body", [])]
            out += ["- " + f(li) for li in sec.get("list", [])]
        out += [c["pages"]["back"], ""]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lang")
    ap.add_argument("--pages", action="store_true")
    a = ap.parse_args()
    c = load_language(a.lang)

    def f(text):
        return fill(text, c)

    lines = pages(c, f) if a.pages else home(c, f)
    name = f"{a.lang}-pages.md" if a.pages else f"{a.lang}.md"
    target = ROOT / "content" / name
    target.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    print(target.relative_to(ROOT))


if __name__ == "__main__":
    main()
