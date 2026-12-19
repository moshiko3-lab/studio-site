# Fingerprints

Every site you build with **scroll-craft** gets one row here, appended after it
ships. The registry exists so your next build can prove it is a different page
rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

The rules and the gate live in the skill's
`references/uniqueness.md`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across the
table. If a planned build fails, change the plan. Never edit a row to make room
for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

Dimension 6 is free, because a signature move is unique by definition. So the
gate really asks for three more out of the remaining five, and a build that
changes only grammar and world will fail it.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|
| marea-venao (Marea Playa Venao, 2026-12-19) | 2.8 Rhythmic cutlist | Loud bar: wordmark, a live price ticker whose speed follows the boat, short language codes, pill CTA | Layered photograph: word between the plate and the cut-out land, cut-out rider and spray in front, pointer depth on fine pointers | 9 flow acts, about 9.7vh on desktop; no pin, scrub or pan; the peak is held in fixed chrome | Full-bleed yellow form that writes a WhatsApp message, then a yellow footer | The throttle: a fixed tow lane where scroll position is the boat's place and scroll speed its knots; past 32 knots the banana capsizes, riders fly off, splash and climb back on | Photographic: one real Venao photograph, Commons stand-ins for the rides | 8811 |

---

## What is taken

Add a bullet here whenever a build claims something a later build should avoid
reusing: a grammar, a nav treatment, a close pattern, a signature move, an
act-count-and-length band. The shared columns are what the next build inherits
as a constraint, so writing them down is the whole point.

- Grammar 2.8 Rhythmic cutlist (marea-venao).
- Nav: a loud bar carrying a live price ticker tied to the page's motion (marea-venao).
- Hero: a display word sandwiched between a photograph's plate and its own cut-out land (marea-venao).
- Shape: 9 flow acts at about 9.5 to 10vh with the peak held in fixed chrome (marea-venao).
- Close: a full-bleed accent-coloured booking form ending the page (marea-venao).
- Signature: scroll velocity as vehicle speed with a capsize threshold (marea-venao).

---

## Appending a row

After shipping, add one line to the table and one bullet to **What is taken** if
the build claimed something new. Fill every column. Say what the build shares
with existing rows.

Rows are append-only. A build that has been superseded stays in the table,
because the space it occupies is still occupied.

---

## Worked example

The skill's author kept a registry of twelve builds across eight page grammars.
If you want to see what a filled-in table looks like, and which shapes tend to
collide, read `EXAMPLES.md` in the scroll-craft repository. Treat it as
illustration only: those rows are somebody else's builds and they do **not**
constrain yours.
