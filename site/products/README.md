# Product templates

One HTML template for each product the studio makes. build.py fills them for the static pictures
(the hero, the service cards, the scene, the preview's resting result); `site/preview.js` fills the
same templates in the live preview. One source for the markup, so both draw the same thing.

Fill rules (both fillers keep them):

- `data-look` on the root becomes `data-palette`, `data-fonts`, `role="img"` and `aria-label`.
- An element with `data-slot="NAME"` is empty in the template; it gets the text of `NAME`
  (business, headline, sub, cta, badge; inside an item: title, text). Text only: build.py escapes
  it, preview.js sets `textContent`. An empty value leaves the element empty, and CSS hides it.
- `<use data-icon="icon">` gets `href=".../icons.svg#i-NAME"` from the product's icon (inside an
  item: the item's icon).
- `<template data-each="items">` repeats its content once per item, in place of the template.
- `<img class="pd-photo" data-photo alt="">` gets the photograph of the product's business
  (`content/photos.json`, named like the icons: `coffee`, `croissant`...): `src`, `srcset` and `sizes`
  from `assets/img/pv/NAME-360.webp` and `-720.webp`, `data-photo="NAME"`, lazy loading. A product
  whose business has no photograph loses the element, and its icon on the tint shows instead. The icon
  stays under the photograph as well, so a file that fails to load still leaves a picture.
  The photograph is the product's look (`photo` in a demo, else its icon), never an address from
  outside: the live preview takes only a name on the build's list.

Palettes (`data-palette`, p1-p8) and font pairs (`data-fonts`, f1-f4) are in `products.css`.

## Screens (the hero's reel)

Each product is four screens (`SCREENS` in `site/preview.js`): the first is the product's own template
above, the other three are `screens/TYPE-ID.html`. render.py embeds them as
`<template data-screen="TYPE-ID">`; only the browser fills them (`drawScreens`), and `site/reel.js`
builds them one after another in the hero, with a tab for each.

| Type | Screens (id, frame shape) |
|---|---|
| landing | hero (laptop), offer (laptop), book (laptop), phone (phone) |
| website | home (laptop), services (laptop), about (laptop), phone (phone) |
| flyer | front (poster), back (poster), story (story), post (square) |
| social | post (square), story (story), carousel (square), profile (phone) |
| deck | cover, agenda, points, close (all slide) |
| app | dash (laptop), calendar (laptop), clients (laptop), phone (phone) |
| automation | flow (panel), chat (phone), log (laptop), alerts (phone) |

The shape becomes the hero frame's `data-frame` while that screen shows (styles.css sizes each one).
A screen's root is `<div class="pd pd--scr pd--NAME" data-shape="SHAPE" data-look>`.

Screen fill rules, on top of the ones above:

- `data-t="KEY"` takes the screen's own words from `content/LANG.json`, `preview_basic.ui.KEY`, in the
  preview's language; `{business}` in them becomes the business's name. Only when the element is empty.
- `<template data-each="items" data-max="N">` repeats at most N items (without `data-max`: the type's
  usual count).
- `<template data-each="LIST">` for any other name (`people`, `days`...) repeats once per entry of
  `preview_basic.ui.LIST`; an entry's fields fill `data-slot` (`name`, `time`, `date`, `state`, `value`,
  and `initials` made from the name), and the item in the same place lends its `title`, `text` and
  `icon`. `data-max` caps it here too.
- `<use data-icon="NAME">` with a name other than `icon` is that fixed icon (a check, a calendar, the
  tab bar's home), when the sprite has it; otherwise the product's icon.
- The reel reveals a screen's parts in order (`PARTS` in reel.js: bars, art, headings, rows, list items,
  slots...). Keep a screen's parts as direct, visible elements so each can appear on its own; a part
  bigger than 0.8% of the screen, or any `.pd-h` or `.pd-art`, gets the selection box.
