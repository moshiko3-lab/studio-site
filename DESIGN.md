# Design

Loud, sunny, fast. The page is cut like a skate video: nine short acts, each
doing something different, and one fixed strip at the bottom of the screen
where the scroll drives a speedboat. The full brief, the feeling curve and the
score are in `scrollcraft/builds/marea-venao/BRIEF.md`.

## Colour

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#052C3F` | Deep sea, the page ground |
| `--surface` | `#0A3A52` | Slabs and panels on the sea |
| `--ink` | `#F7F3E8` | Foam: text on the sea, the light section ground |
| `--ink-soft` | `#9EC3D1` | Secondary text on the sea |
| `--accent` | `#FFD60A` | Banana yellow: the word, buttons, the booking ground |
| `--deep` | `#0B1B26` | Text on yellow and on foam |
| `--deep-soft` | `#3F515C` | Secondary text on yellow and foam |
| `--err` | `#7A1500` | Form errors on yellow |

Every text pair clears 4.5:1 (body) or 3:1 (large), measured on the built page.

## Type

- **Karantina 700** for display: the hero word, headings, prices. Latin headings
  are set in capitals.
- **Rubik 300 to 800** for text.

Both are self-hosted with Hebrew, Latin and Latin Extended subsets.

## Structure

1. Hero: the photograph of Venao in two layers with VENAO between them (behind
   the palm and the island), a wakeboarder and the spray off the board in front.
2. Three rides: three huge words, each a link to its act.
3. Banana: wipes in from the reading side.
4. Wipeout: the peak. The tow lane grows; scroll fast and the banana capsizes.
5. Tube: opens through an iris.
6. Wakeboard: photograph and prices.
7. Calm water: one slow sentence. The quiet before the practical part.
8. Where and when: plain facts on foam.
9. Book: the yellow form, then the footer.

## Motion rules

- The tow lane: the boat's place on the lane is how far down the page you are;
  scroll speed is its speed in knots. Past 32 knots the riders are thrown in,
  swim, and climb back on. The wipeout count and top speed are the visitor's own.
- Hero pointer depth works only with a fine pointer.
- Under reduced motion nothing moves with the scroll: no spray, no capsize, no
  ticker; every text is shown and the peak shows the banana as a still photograph.
- Without JavaScript every act is visible and the form explains how to book on
  WhatsApp directly.
- Right to left is a mirror, not a translation: the boat travels leftwards, the
  rider faces left, the reveals start from the right.
