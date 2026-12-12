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

Palettes (`data-palette`, p1-p8) and font pairs (`data-fonts`, f1-f4) are in `products.css`.
