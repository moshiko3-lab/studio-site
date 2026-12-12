software (an AI design studio: websites, landing pages, flyers, decks, apps, automations; a live AI preview on the page)
deal: hero split · nav nav-cards (panel: the three portfolio screens) · close close-type · footer footer-statement · rhythm space · buttons solid · mark dots · ground sage · palette: the owner's approved Paper & Ink through `start.mjs brand` (#ffffff ground, #111111 ink, #1f3cff accent: a print shop's paper, ink and one electric blue, the studio's own direction) · type: dealt `funnel` (Funnel Display / Funnel Sans), replaced by the approved Frank Ruhl Libre 900 + Heebo 400–600 (waiver: the skill's type library has no Hebrew faces) · moments: pinned-chapters (#process), liquid-type (#statement) · scene: product-assembles-into-its-action (#how) · effect: fx-prompt with edge-glow (#preview) · WebGL contexts: 1 of 4

Voice: facts only (copy-registers.md 1), one move from 12: "we" for the studio, plural "you" (Hebrew), "you" (English), "usted" (Spanish); prices and days as numbers; no virtue words; one admission: the preview is an automatic draft, a person does the real work. The full copy is in content/*.json; content/en.md is the lint draft.

Sections (1440x900; phone and tablet counts in brackets when they differ). Picture-less sections (statement, FAQ) never touch; #order carries the WhatsApp message as its picture:
- hero · split · what is sold, for whom, one hard fact (landing page from $490, ready in 3–5 working days) · the product window cycling its own outputs (GSAP, pause button) · object · 1
- #how · the big scene: one sentence becomes a landing page, 5 steps, folds into the "Start an order" action · the studio's request screen as HTML · scene · 1 at rest, 2 live
- #services · eight services as a 4x2 grid, each with a small live sample, delivery days, price from and an order link (the samples sit at three placements so the cards differ) · UI fragments of each output · parts · 2 (phone: a price list without samples or links, one WhatsApp button under it)
- #statement · liquid-type: AI for speed, a person for quality · type · 1
- #work · three real projects in device frames · portfolio screens (romyhovav, shokogi, the SHOKOGI manager on demo data); each heading says what was built, the domain is the link · world · 1 (2 at 640–1279 and on phone)
- #preview · the brand line as its heading; fx-prompt and the generated draft in its frame · the live AI preview (effect) · object · 2
- #process · pinned-chapters: request, draft and two rounds of changes, files and source files · drawn windows · use · 2 live
- #faq · seven questions in details/summary · none (plain zone) · 1
- #order · WhatsApp wizard and the contact form, with the phone showing the message as it is written · the message on a phone (UI) · use · 2 (the wizard and phone on the first screen, the form on the second)
- footer.closing · close-type with the main action, then the links · 1

Main action, word for word everywhere: הזמנה בוואטסאפ / Order on WhatsApp / Pedir por WhatsApp.

RTL spike (phase 1; the spike page was removed in phase 3, its findings are in the built pages): the kit mirrors under dir="rtl" with site/rtl.css; the scene, both moments and fx-prompt need no script change. check.mjs reads edges left-to-right, so its edge-left, edge-right and lines findings are false on the Hebrew page; the full gate runs on /en/ and /es/, the Hebrew page takes the direction-free checks.

Phase 3 layout notes: every two-column section splits on one line (the right column starts at column 7, 732px at 1440). Buttons that open WhatsApp carry WhatsApp's own mark (simple-icons, CC0; the nav button has none, it is too small). At 1280+ with a window under 900px tall (1366x768, 1280x800 laptops) the sections grow with their content instead of the kit's fixed height, so nothing overlaps. Product samples are drawn mocks (data-ui), styled by products.css, not kit UI fragments. Five waivers in .taste-skill/waivers.json, each with its reason.
