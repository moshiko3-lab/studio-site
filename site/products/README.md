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
