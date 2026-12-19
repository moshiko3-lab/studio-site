# Marea Playa Venao

The landing page for banana boat, tube and wakeboard rides from the beach at
Playa Venao, Panama. Hebrew (right to left, the default), English and Spanish.
Booking goes through WhatsApp: the form writes the message and opens the chat.

## Build

    python3 build.py --out dist          # Python 3.11+, standard library only
    python3 -m unittest discover -s tests/build -v
    python3 -m http.server 8811 -d dist  # then open http://127.0.0.1:8811/

`build.py` reads `content/shared.json` (facts every language shares) and
`content/{he,en,es}.json` (the words), checks them, and writes `dist/`: the home
page and three text pages (privacy, accessibility, credits) in each language,
a 404 page, `sitemap.xml` and `robots.txt`. Everything in `site/` is copied to
`dist/assets/`.

## What is where

| Path | What it is |
|---|---|
| `build.py` | The whole page markup, the content checks and the build |
| `content/` | Copy in three languages, prices, rides, photo credits, the tow lane's geometry |
| `site/venao.css`, `site/venao.js` | The page's own styles and motion: hero depth, the ticker, the tow lane |
| `site/booking.js` | The booking form: checks each field, then opens WhatsApp with the message |
| `site/sc/` | The scroll-craft engine, copied unchanged. Do not edit it |
| `site/img/` | Photographs. All are licensed Wikimedia Commons pictures, credited on the credits page |
| `site/fonts/` | Karantina (display) and Rubik (text), self-hosted, OFL |
| `scrollcraft/` | The design brief (`builds/marea-venao/BRIEF.md`) and the fingerprint registry |
| `tests/build/` | Unit tests for the build and the built pages |

## Before launch

These are stand-ins and assumptions, marked in `content/shared.json` and on the
page (`data-assumed`):

- the WhatsApp number (`12025550123` is a demo) and the email (`.example`);
- prices, hours, life jackets and the tip-over rule;
- the photographs: only the hero photograph shows Playa Venao itself; the ride
  photographs are stand-ins from other places until the owner's own arrive;
- `site_url` in `content/shared.json`, the address the canonical, share and
  sitemap links use.
