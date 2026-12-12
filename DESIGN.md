---
name: Abraka studio site
description: Paper & Ink. A white sheet, black ink and one electric blue, on the taste-skill system.
colors:
  paper: "#ffffff"
  paper-grey: "#f1f1f1"
  ink: "#111111"
  ink-muted: "#555555"
  electric-blue: "#1f3cff"
  ink-inverse-surface: "#1e1e1e"
  inverse-muted: "#9a9a9a"
  sage-ground: "#cdd6c6"
  sage-surface: "#dce3d6"
  sage-ink: "#262d24"
typography:
  display:
    fontFamily: "Frank Ruhl Libre, Times New Roman, serif"
    fontSize: "clamp(38px, 3.24vw + 25.4px, 72px)"
    fontWeight: 900
    lineHeight: 1.04
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Frank Ruhl Libre, Times New Roman, serif"
    fontSize: "clamp(30px, 1.72vw + 23.3px, 48px)"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
  lead:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
  body:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
  label:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
rounded:
  sm: "8px"
  md: "12px"
  lg: "20px"
  btn: "8px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "64px"
  s-9: "96px"
  s-10: "128px"
components:
  button-primary:
    backgroundColor: "{colors.electric-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.btn}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.btn}"
    height: "44px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "44px"
  card:
    backgroundColor: "{colors.paper-grey}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: Abraka studio site

## Overview

**Creative North Star: "A print shop's proof sheet"**

The owner approved the "Paper & Ink" direction: a white sheet, black ink, and one electric blue for actions and the live parts. The layout, components, motion and quality gate come from taste-skill 2.5.1, copied into `site/assets/` unchanged. Its deal for this page (`.taste-skill/plan.md`) is: split hero, nav-cards, close-type, footer-statement, the `space` rhythm, solid buttons, the `dots` mark and the sage lit ground. Right to left is a first-class layout through `site/rtl.css`, which mirrors the kit without editing it. Light only: the page sets `color-scheme: light`.

The product is the picture. Every section shows a real output: drawn HTML products (flyer, landing page, slide, dashboard, flow), the studio's request screen in the scene, real portfolio screenshots in device frames, and the live AI preview.

**Key Characteristics:**
- White paper ground, near-black ink, one blue for actions and live states.
- A serif display face at weight 900 over a plain sans for text, in Hebrew and Latin.
- One section per screen, equal content edges on the 1280px container, 80px side gutters at 1440.
- The motion the kit gives: one hero entrance on load, one big scene (#how), two dealt moments (#process pinned chapters, #statement liquid type), the fx-prompt edge glow (#preview), and the hover layer.

## Colors

Paper, ink and one blue. The sage ground lights the UI panels only.

### Primary
- **Electric Blue** (#1f3cff): the main action (filled buttons), links on hover, the fx-prompt glow, live and active states. About 6.7:1 on white.

### Neutral
- **Paper** (#ffffff): the page ground.
- **Paper Grey** (#f1f1f1): surfaces and cards.
- **Ink** (#111111): text and the inverse band.
- **Ink Muted** (#555555): secondary text, the grey half of a heading.
- **Inverse Surface** (#1e1e1e) and **Inverse Muted** (#9a9a9a): the dark band and its secondary text.
- **Sage Ground** (#cdd6c6), **Sage Surface** (#dce3d6), **Sage Ink** (#262d24): the lit ground behind UI fragments and drawn windows (`data-ground="sage"`).

### Named Rules
**The One Blue Rule.** Blue marks what acts or is live; nothing decorative is blue.
**The Client's Colours Rule.** The preview's 8 palettes and 4 font pairs belong to the visitor's business and stay inside device frames; the page around them stays Paper & Ink.

## Typography

**Display:** Frank Ruhl Libre 900, fallback Times New Roman. A heavy Hebrew-and-Latin serif that reads like print.
**Body:** Heebo 400 to 600, fallback system-ui. Plain, with Hebrew, Latin and the Spanish accents (á é í ó ú ñ ¿ ¡).
Both are self-hosted woff2 under the OFL (`site/fonts/`).

### Hierarchy
- **Display / h1** (900, clamp 38 to 72px, line-height 1.04, -0.01em): the hero heading.
- **Headline / h2** (900, clamp 30 to 48px, line-height 1.1, -0.01em): one per section.
- **Title / h3** (600, 24px): card and step titles.
- **Lead** (400, 18px): the line under a heading.
- **Body** (400, 16px): text; fields never under 16px.
- **Label** (500, 13px): labels, delivery times, small UI.

## Layout

The kit's grid: a 1280px container, 80px gutters at 1440 and 24px at 390, a 24px column gutter. Every `main > section` holds one `.wrap`, its h2 first, and is one or two screens tall at 1440x900 (`--h: 1|2`). A 48px heading-to-content gap (32px on a phone). Spacing comes from the 4/8 scale (`--s-1` to `--s-10`). Breakpoints are the kit's: 1440, 1024, 820, 768 and 390 are checked, plus 320 for overflow. In right to left the start edge is the right; `site/rtl.css` mirrors arrows, underlines, floats and the moments' rails.

## Elevation & Depth

Flat by default. Drawn products and device frames get one soft shadow, `0 1px 2px rgb(0 0 0 / .06), 0 24px 48px -24px rgb(0 0 0 / .25)`; nothing else is raised. A linked card lifts 2px on hover.

## Shapes

The kit's soft radius scale (`data-radius="soft"`): 8px small, 12px medium, 20px large (cards), 8px buttons. Hairlines are ink at 11% (`--line`) and 20% (`--line-strong`). Pills only inside drawn UI (the request field, the drawn product buttons).

## Components

- **Buttons:** solid, 44px tall (36px small). The primary is filled electric blue with white text; the secondary is outlined ink. They step on hover and press at `scale(0.97)` within 100 to 160ms. Focus shows the kit's ring at once.
- **Navigation:** nav-cards: the brand, six section links with drawn underlines, the language switch (עברית · English · Español) and the main action button. On a phone: the brand, the action and a full-screen menu.
- **Cards:** the services grid, eight cards (4x2 at 1440, 2 columns on a tablet, 1 on a phone), each with a small live sample, the name, what is included, the delivery time and "from $". One card family on the page.
- **Inputs:** visible labels, 16px text, 44px tall, each error under its own field.
- **Signature: the live preview.** An fx-prompt field with an edge glow, four idea chips, a "Get a preview" button, and the generated preview drawn in its device frame, announced through `aria-live`.
- **Signature: the assembling scene.** `product-assembles-into-its-action` in #how: the studio's request screen builds in five steps and folds into the "Start an order" action.

## Do's and Don'ts

### Do:
- **Do** keep the main action word for word: "הזמנה בוואטסאפ" / "Order on WhatsApp" / "Pedir por WhatsApp", in the nav, the hero, the close and the phone bar only.
- **Do** take every colour, size, radius and space from these tokens and the kit's variables.
- **Do** give every moving part a finished still: phone, reduced motion, no JavaScript, a failed module.
- **Do** gate hover effects behind `(hover: hover) and (pointer: fine)` and use `cubic-bezier(0.23, 1, 0.32, 1)` for our own UI motion, 300ms at most.

### Don't:
- **Don't** edit the kit's files in `site/assets/`; overrides go in `site/rtl.css` or the page's own CSS.
- **Don't** add a dark mode, a second accent colour, violet, gradients or decorative blue.
- **Don't** fade cards in on scroll, add parallax to text, carousels, tilt, or timed tabs.
- **Don't** put a caption under a picture, or invent a testimonial, figure, client or award.
