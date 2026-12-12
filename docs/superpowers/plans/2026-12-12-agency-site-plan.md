# תוכנית ביצוע: אתר הסטודיו

**תאריך:** 2026-12-12
**אפיון:** [`docs/superpowers/specs/2026-12-12-agency-site-design.md`](../specs/2026-12-12-agency-site-design.md) (גרסה 4)
**סטטוס:** אושרה; בביצוע. שלב 1 (ניסוי RTL) עבר ואושר, כולל שכבת הקולנוע בעברית.

**המטרה:** אתר תלת-לשוני (עברית, אנגלית, ספרדית) לסטודיו שעובד עם AI, ברמה קולנועית. האתר כולל:
- פתיחה שנכנסת בטעינה וסצנה גדולה אחת שמופעלת בגלילה.
- תצוגה מקדימה חיה ב-Claude Opus 5.5, עם גיבוי בסיסי בדפדפן.
- הזמנה בוואטסאפ ובטופס.
- בודקי האיכות של taste-skill, שעוברים לפני כל מסירה.

**איך עובדים:**
- כל משימה בנויה כך: בדיקה שנכשלת, מימוש, הרצה עד שהבדיקה עוברת, commit אחד.
- דחיפה לענף `claude/admiring-rubin-cev8wz` בסוף כל שלב.
- בסוף כל שלב: צילומי מסך לעין, ושליחה לבעלים בנקודות שמסומנות ★.
- הסיכון הגדול ביותר (ימין-לשמאל עם ערכת הסקיל) נבדק ראשון, בשלב 1.

---

## החלטות שהתוכנית נועלת

| נושא | החלטה | למה |
|---|---|---|
| שם עבודה | **Abraka** (מהרשימה הקצרה) | צריך שם כלשהו בעמוד; הוא מוחלף במקום אחד, `content/shared.json` |
| מספר וואטסאפ עד שיגיע האמיתי | `12025550123` (טווח 555-01xx שמור לסיפורת, לכן אינו של אף אחד), מסומן `whatsapp_is_demo: true` | הבנייה מדפיסה אזהרה כל עוד הוא דמו |
| אימייל עד שיגיע האמיתי | `hello@abraka.example` | אותה סיבה |
| כתובת הפונקציות | ריקה עד שפרויקט Supabase קיים | עד אז התצוגה עובדת במצב בסיסי והטופס פותח וואטסאפ ישירות |
| קישורים פנימיים | יחסיים, מחושבים בבנייה לפי עומק העמוד | האתר יושב ב-`/studio-site/` ב-GitHub Pages, ואחר כך בשורש דומיין. canonical, hreflang ו-OG מוחלטים, מ-`site_url` |
| גופנים | Frank Ruhl Libre 900 + Heebo 400–600, מאוחסנים באתר (woff2, רישיון OFL) | בלי בקשות ל-Google בזמן גלישה; טוב לביצועים ולפרטיות |
| אייקונים בתצוגות | מתוך ספריית האייקונים המקומית של הסקיל; אם חסר, `lucide-static` מ-npm (רישיון ISC) | `icons.mjs` של הסקיל מושך מ-jsDelivr, שחסום כאן |
| פלט מובנה מ-Claude | הסכמה שנשלחת ל-API בלי מגבלות אורך או כמות. המגבלות כתובות בתיאורי השדות ונאכפות בשרת: מחרוזת ארוכה נקצצת בגבול מילה עם "…"; פחות מ-3 פריטים או ערך מחוץ לרשימה = דחייה; יותר מ-6 פריטים = חיתוך ל-6 | לפי מה שאני יודע, הפלט המובנה של Anthropic לא תומך ב-`maxLength`/`maxItems`. אבדוק בתיעוד בזמן הבנייה; כך זה עובד בכל מקרה |
| אימות JWT בפונקציות | `verify_jwt = false` בשתיהן | נקודות קצה ציבוריות עם הגבלת קצב משלהן. ייבדק מול תיעוד Supabase לפני פריסה |
| הסקילים במאגר | נשמר `skills-lock.json`; תיקיות הסקילים ב-`.gitignore`; `npx skills install` משחזר אותן | taste-skill שוקל 40MB |
| חלוקת תפקידים בין הסקילים | **taste-skill**: מבנה, סעיפים, סצנה, רגעים ושער האיכות. **impeccable**: ביקורת בלבד (`detect`, `critique`, `audit`), בלי מסלול "עבודה חדשה" ובלי hooks. **emil-design-eng**: ליטוש הרכיבים שלנו וסקירת "לפני / אחרי / למה". **GSAP**: core בלבד, לשני צירי זמן (פתיחה ותצוגה). **web-design-guidelines** (Vercel): עוד מעבר ביקורת בשלב 8. **webapp-testing** (Anthropic): בדיקות חד-פעמיות בלבד; חבילת הבדיקות נשארת Playwright ב-Node. **threejs-webgl, react-three-fiber, motion-framer, babylonjs-engine**: מותקנים, לא בשימוש. האתר בלי React, ו-taste-skill מתיר תלת-ממד רק כשהבריף מבקש אותו במפורש | כדי שארבעה כלים לא ימשכו לכיוונים שונים. בסתירה: האפיון ← taste-skill ← השאר |
| שחזור הסקילים בסשן חדש | `npx skills install` (taste-skill, emil, לפי `skills-lock.json`); `npx impeccable install -y --providers=claude --scope=project --no-hooks`; ההתקנות הגלובליות (`-g`) נמחקות כשהסביבה נסגרת | נכתב ב-README |
| בדיקות | Python `unittest` לבנייה; `@playwright/test@1.63.0` (אותה גרסה כמו ה-Chromium המותקן); Deno 2 לפונקציות | בלי תלות בגרסת דפדפן אחרת |

---

## שלב 0: תשתית

### משימה 0.1: שלד המאגר וכלי הבדיקה
**קבצים:** `.gitignore`, `package.json`, `playwright.config.mjs`, `README.md`

1. `.gitignore`:
   - `dist/`, `node_modules/`, `test-results/`, `playwright-report/`
   - `.claude/skills/design-taste-frontend/`, `.claude/skills/emil-design-eng/`, `.claude/skills/impeccable/`, `.claude/agents/impeccable-*`
   - `.taste-skill/chrome-*`, `shots/`
2. `package.json` עם `@playwright/test` בגרסה `1.63.0` בדיוק.
   - סקריפטים: `build` (`python3 build.py`), `test:unit` (`python3 -m unittest discover -s tests/build`), `test:e2e` (`playwright test --trace off`), `test:fn` (`deno test -A supabase/functions`).
3. `playwright.config.mjs`:
   - `webServer`: `python3 -m http.server 4173 -d dist`, אחרי `python3 build.py --functions-url https://fn.test.invalid/functions/v1`.
   - בדפדפן הבדיקה, `page.route` מיירט כל קריאה לכתובת הזו.
   - פרויקטים: `desktop` (1280×800) ו-`phone` (390×844).
4. התקנת Deno: `npm i -g deno@2`. אם לא עובד: בינארי מ-GitHub Releases. ב-CI: `denoland/setup-deno@v2`.
5. **בדיקה:** `npx playwright --version` מדפיס 1.63.0; `deno --version` עובד.
6. commit: `chore: tooling for build, browser and function tests`

### משימה 0.2: GSAP core מקומי
- `npm pack gsap@3.15.1`, ואז העתקה של `dist/gsap.min.js` ל-`site/vendor/gsap.min.js`, יחד עם קובץ הרישיון שבחבילה.
- גרסה נעולה ורשומה ב-README.
- commit: `vendor: GSAP core, self-hosted`

### משימה 0.3: גופנים
**קבצים:** `tools/fetch_fonts.py`, `site/fonts/*.woff2`, `site/fonts/OFL.txt`

1. סקריפט שמוריד את קובצי ה-woff2 מ-`fonts.googleapis.com/css2` (מותר ברשת), בתתי-הקבוצות hebrew, latin ו-latin-ext:
   - Frank Ruhl Libre 900
   - Heebo משתנה 400–600
2. הקבצים נשמרים במאגר, עם `@font-face` שמוכן להדבקה.
3. **בדיקה:** עמוד בדיקה עם "שלום ¿Qué tal? á é í ó ú ñ ¡" מצולם; כל האותיות בגופן הנכון, בלי ריבועים.
4. commit: `assets: self-hosted Hebrew and Latin fonts`

---

## שלב 1: בדיקת סיכון: ימין-לשמאל עם ערכת הסקיל, והחלוקה ★

זה השלב שקובע אם הכיוון הקולנועי עובד בעברית. אם הוא נכשל, עוצרים ומדווחים לבעלים עם אפשרויות לפני שממשיכים.

### משימה 1.1: חימוש השער והחלוקה
מריצים את taste-skill לפי הסדר שלו (`SKILL.md`, סעיף 4). כל הפקודות רצות מתיקיית הפרויקט:

```bash
S=.claude/skills/design-taste-frontend
node $S/scripts/gate.mjs --start dist/en/index.html --root dist --kind software \
  --category "websites, flyers, decks, apps and automations made with AI" --primary "Order on WhatsApp"
node $S/assets/layout/deal.mjs --type software --has ui --history .taste-skill/layout-history.json
node $S/scripts/start.mjs brand --page software --bg "#ffffff" --ink "#111111" --accent "#1f3cff" --muted "#555555" --type <first pairing the deal prints> --radius soft
node $S/scripts/moments.mjs pick --page software --count 2 --fits section,statement --scene product-assembles-into-its-action --effects edge-glow --history .taste-skill/history.json
# then the random-pick one-liner from SKILL.md section 4, over the software lists (nav, footer, close, rhythm, buttons, mark)
```

1. כותבים את `.taste-skill/plan.md`:
   - שורה 1: הסוג (software).
   - שורה 2: תוצאת החלוקה. הפתיחה, הרגעים, הניווט והתחתית יוצאים מההגרלה; הצבעים, הסצנה והאפקט נקבעו באפיון.
   - שורה לכל סעיף: מזהה, רעיון, תמונה, גובה במסכים, ואיזה רגע או סצנה יושבים בו.
2. אם תוצאה לא מתאימה לתוכן (למשל פתיחה בלי מקום למוצר), מחלקים שוב לפי כללי הסקיל ורושמים למה.
3. **שימו לב:** אחרי החימוש, השער רץ אוטומטית בסוף כל תור עבודה של Claude Code (hook של הסקיל). `gate.mjs --done "<הסיבה>"` סוגר אותו אם הבעלים מבקש לעצור.
4. commit: `taste: armed gate, dealt layout and moments`

### משימה 1.2: עמוד ניסוי ב-RTL
**קבצים:** `spike/rtl.html` (נמחק אחרי השלב), `site/rtl.css`

1. מעתיקים לפרויקט את חלקי הערכה שהעמוד צריך:
   - `system.css` ו-`system.js`
   - `motion/`
   - `moments/`: הטוען והרגעים שחולקו
   - `scenes/`: `scenes.js`, `lib.js`, `scenes.css`, `product-assembles-into-its-action/`
   - `components/fx-prompt` + `edge-glow`
2. בונים עמוד אחד ב-`dir="rtl" lang="he"` עם הפתיחה שחולקה, הסצנה, תיבת הפרומפט ורגע אחד, ומטקסט עברי אמיתי.
3. כותבים את `site/rtl.css`:
   - היפוך מאפיינים פיזיים (left/right) למאפיינים לוגיים, או דריסות תחת `[dir="rtl"]`.
   - בעותק שבפרויקט: תיקון כיוונים בתסריטי הסצנה והרגעים, אם הם מניחים כיוון משמאל לימין.
   - עותק הסקיל עצמו לא נערך.
4. **בדיקה:**
   - צילומים ב-1440 וב-390, בהתחלה, באמצע ובסוף הסצנה.
   - `check.mjs` על עמוד הניסוי.
   - הקריטריון: אין חפיפות, אין גלילה לרוחב, והסצנה נבנית מימין לשמאל באופן טבעי.
5. **נקודת החלטה ★:** שולחים לבעלים את הצילומים.
   - אם זה עובד: ממשיכים.
   - אם לא: מדווחים מה נשבר, עם שתי אפשרויות. (א) עברית עם סצנה בכיוון LTR. (ב) שכבת קולנוע מלאה רק באנגלית ובספרדית.
6. commit: `spike: taste kit under right-to-left` (הניסוי נמחק בסוף שלב 3)

---

## שלב 2: תוכן ובנייה

### משימה 2.1: קובצי התוכן
**קבצים:** `content/shared.json`, `content/he.json`, `content/en.json`, `content/es.json`

1. `shared.json` מכיל:
   - `brand`, `whatsapp`, `whatsapp_is_demo`, `email`, `site_url`, `functions_url`
   - `prices` (מפתח לכל שירות: landing 490, website 1200, flyer 59, posts10 290, deck 390, app 3500, automation 390, bot 990)
   - `services_order`, `languages: ["he","en","es"]`
2. כל קובץ שפה מכיל את אותם מפתחות:
   - `meta`, `nav`, `hero` (כולל `demos`: 5 אובייקטי תצוגה למחזור), `services`, `work`, `how` (6 שלבים + שורת סגירה)
   - `preview` (תווית, דוגמאות, סטטוסים, שגיאות, הסתייגות), `faq`, `order` (אשף, טופס, שורת פרטיות), `footer`
   - `pages.accessibility`, `pages.privacy`, `wa.template`
   - מפתח `prices` אופציונלי דורס את המחירים לשפה מסוימת (סעיף 4 באפיון).
3. הניסוח לפי `copy.md` ו-`copy-voice.md` של הסקיל:
   - שורת קול אחת בראש קובץ התוכן.
   - כותרת עם שם עצם, כפתור עם פועל ומושא, עובדה קשה במסך הראשון.
   - בלי מילים ריקות (seamless, cutting-edge, "מהפכני").
   - העברית נכתבת ראשונה, ואז אנגלית וספרדית. הספרדית מסומנת "לבדיקת דובר ילידי".
4. **בדיקה:** `copy-lint.mjs` על טיוטת האנגלית (`content/en.md` שנוצר מה-JSON). כל FAIL מתוקן; כל WARN מתוקן או מוסבר.
5. commit: `content: copy in Hebrew, English and Spanish`

### משימה 2.1א: `PRODUCT.md` ו-`DESIGN.md` דרך impeccable
- `/impeccable init`: מתעד את המוצר (מי הקהל, מה נמכר, טון) ואת מערכת העיצוב שכבר נקבעה ("נייר ודיו", הגופנים, החלוקה של taste-skill).
- תיעוד בלבד. לא בוחרים "עולם" חדש.
- זה נותן לגלאי ולביקורת של impeccable הקשר נכון בהמשך.
- commit: `docs: product and design notes for the review tools`

### משימה 2.2: `build.py`
**קבצים:** `build.py`, `tests/build/test_build.py`

**ממשק:** `python3 build.py [--out dist] [--functions-url URL] [--site-url URL]`. ספרייה סטנדרטית בלבד.

**בדיקות קודם** (`unittest`), כל אחת נכשלת לפני המימוש:
1. מפתח שחסר בשפה אחת: יציאה עם קוד 1 ורשימת המפתחות החסרים.
2. טקסט עם `<script>` בתוכן יוצא מוברח (`&lt;script&gt;`).
3. שלושה עמודים נוצרים: `dist/index.html` (`lang="he" dir="rtl"`), `dist/en/index.html` ו-`dist/es/index.html` (`ltr`).
4. כל עמוד: `canonical` נכון, `hreflang` לשלוש השפות + `x-default` לעברית, `og:image` לשפה שלו.
5. מחירים בפורמט `$1,200` בכל שפה; דריסת מחיר לשפה עובדת.
6. קישורים פנימיים יחסיים: מ-`/en/` לעברית `../`, לנכסים `../assets/…`.
7. צילום עבודה חסר ב-`site/portfolio/` = כישלון בנייה.
8. `whatsapp_is_demo` = אזהרה מודפסת, לא כישלון.
9. `sitemap.xml` מכיל תשעה עמודים (3 ראשיים, 3 נגישות, 3 פרטיות); `robots.txt` מצביע עליו.
10. JSON-LD מסוג `ProfessionalService` תקין (`json.loads`).

**מימוש:**
- `template.html` עם נקודות הכנסה `<!--@section-->`. כל סעיף נבנה בפונקציית Python שמחזירה HTML עם `html.escape`.
- דפי נגישות ופרטיות נבנים מאותה מעטפת.
- `site/` מועתק ל-`dist/assets/`.

commit: `build: three languages from one template, with checks`

---

## שלב 3: העמוד, סעיף אחרי סעיף

כל סעיף נבנה לפי המתכון שלו ב-`sections-library.md` ובמחלקות של `system.css`. כל סעיף הוא `main > section` עם `.wrap` אחד, h2 ראשון, ו-`--h: 1` או `2`.

### משימה 3.1: מעטפת: head, ניווט, תחתית, סגירה
- head:
  - title ו-description לשפה
  - OG, icon, `theme-color`, `color-scheme: light`
  - שורת `m-enter`, ו-preload לגופנים
- skip link.
- הניווט שחולק: שם, קישורים, מתג שפה (עברית · English · Español), וכפתור וואטסאפ שהוא `<a>` אמיתי.
- התחתית והסגירה שחולקו.

**בדיקות E2E (חלק מבדיקה 1 ו-3 באפיון):**
- `lang` ו-`dir` נכונים.
- מתג השפה מוביל לעמוד הנכון בכל שפה.
- אפס שגיאות קונסול.

commit: `page: shell, navigation, footer`

### משימה 3.2: הפתיחה
- הפריסה שחולקה, עם `data-enter`.
- h1 "סטודיו AI לאתרים, פליירים ומצגות לעסקים" (באישור הבעלים; משפט המיתוג עובר לכותרת סעיף התצוגה), שורת הסבר ועובדה קשה.
- שני כפתורים: "נסו תצוגה חיה" ו"הזמנה בוואטסאפ".
- מסגרת מוצר שמכילה פלייר גמור ב-HTML/CSS. זה מצב ה-no-JS וה"הפחתת תנועה".
- משפט סטטי לקוראי מסך, והבריף המוקלד מסומן `aria-hidden`.

commit: `page: hero`

### משימה 3.3: רשת השירותים
- 8 כרטיסים. בכל אחד: דוגמה חיה קטנה (מקום שמור שמתמלא בשלב 4), שם, מה כלול, זמן אספקה, "החל מ-$".
- **בדיקה 11:** 8 כרטיסים, כל אחד נגיש במקלדת, ובכל אחד מחיר ב-$.

commit: `page: services grid`

### משימה 3.4: עבודות במסגרות מכשיר
- טלפון: רומי. מחשב נייד: shokogi.com, ומערכת הניהול.
- התמונות נטענות בעצלתיים, עם alt בשפת העמוד.
- כיתוב "מערכת פנימית, מוצגת עם נתוני דמו" יושב בטקסט הכרטיס ולא מתחת לתמונה, כי כלל 1 של הסקיל אוסר כיתוב מתחת לתמונה.

commit: `page: work in device frames`

### משימה 3.5: איך זה עובד: הסצנה
- המבנה מתוך ההערה בראש `scene.js` של `product-assembles-into-its-action`.
- המסך הוא ממשק התצוגה עצמו ב-HTML, וכל חלק מסומן `data-at` לשלב שבו הוא מגיע.
- 6 פריטי שלבים (4–10 מילים כל אחד), שורת סגירה, והפעולה: כפתור וואטסאפ אמיתי.
- `--h: 1`. ב-head: הסגנונות של הסצנה, ושורת `sc-js`.

commit: `page: how it works as the assembling scene`

### משימה 3.6: "תארו, ותראו": סימון בלבד
- טופס אמיתי:
  - `textarea` עם תווית גלויה ו-`maxlength=300`
  - 4 כפתורי דוגמה וכפתור "הראו לי"
- אזור התוצאה עם `aria-live="polite"`.
- `fx-prompt` עם `edge-glow` על התיבה.
- בלי JS: הטופס מוסתר, ובמקומו קישור וואטסאפ.

commit: `page: preview section markup`

### משימה 3.7: שאלות נפוצות
- `details`/`summary`, לפי התשובות בסעיף 5.7 באפיון.

commit: `page: questions`

### משימה 3.8: הזמנה: אשף וטופס
- **האשף:** כפתורי שירות (`radio` מעוצבים), שם עסק ותיאור, "מתי" (השבוע / החודש / גמיש), ושליחה.
- **בלי JS:** קישור `wa.me` עם הודעה כללית.
- **הטופס:** שם, טלפון או אימייל, שירות, הודעה, שדה מלכודת מוסתר (`website`, עם `tabindex="-1"` ו-`autocomplete="off"`), ושורת פרטיות.
- כל שגיאה מוצגת מתחת לשדה שלה.

commit: `page: order wizard and form`

### משימה 3.9: הצהרת נגישות והצהרת פרטיות
- **נגישות** (3 שפות, `/accessibility/`):
  - רמת התאימות (WCAG 2.1 AA)
  - תאריך הבדיקה האחרונה
  - מגבלות ידועות
  - דרך פנייה לרכז נגישות: הבעלים, עם האימייל והוואטסאפ
- **פרטיות** (`/privacy/`):
  - מה נאסף: הטופס, וטקסט התצוגה
  - למה, איפה נשמר (Supabase), כמה זמן
  - איך מבקשים מחיקה
- **בדיקות E2E 1–3 ו-12:**
  - שלושת העמודים טוענים בלי שגיאות קונסול.
  - אין גלילה לרוחב ב-360, 400, 768 ו-1280, בכל שפה.
  - כל המחירים ב-$.
  - Tab מגיע לכל קישור וכפתור, וה-focus גלוי (בודקים `outline` או `box-shadow` מחושב).

commit: `pages: accessibility and privacy statements` + מחיקת `spike/`

---

## שלב 4: מנוע התצוגות (`site/preview.js`)

אותו מנוע מצייר את מחזור המוצרים בפתיחה, את הדוגמאות בכרטיסי השירותים, את הסצנה ואת התצוגה החיה.

### משימה 4.1: פלטות, גופנים, אייקונים
- 8 פלטות (p1–p8) כ-CSS custom properties: רקע, דיו, הדגשה, משטח.
  - כל אחת נבדקת לניגודיות AA בסקריפט קטן, `tools/check_palettes.mjs`.
  - בלי סגול (כלל של הסקיל).
- 4 צמדי גופנים (f1–f4), כולם עם עברית ולטינית:
  - f1: Frank Ruhl Libre + Heebo (כבר טעונים)
  - f2: Rubik
  - f3: Secular One + Assistant
  - f4: Varela Round
  - f2–f4 נטענים רק כשתצוגה משתמשת בהם (`FontFace`), כדי לא להכביד על הטעינה הראשונה.
- `site/icons.svg`: ספרייה של כ-30 אייקונים (חנות, קפה, כושר, יופי, נדל"ן, רכב, חינוך, בריאות, מסעדה, גלישה, צילום וכו').
- commit: `preview: palettes, font pairs, icon sprite`

### משימה 4.2: מצייר התבניות
**ממשק:** `renderPreview(data, mountEl)` → DOM בתוך המסגרת הנכונה. `sanitize(data)` רץ קודם ומחזיר אובייקט בטוח.

`sanitize` עושה שלושה דברים:
- ערכי enum מחוץ לרשימה מוחלפים בברירת מחדל.
- מחרוזות נחתכות לפי המגבלות שבאפיון.
- פריטים מצטמצמים ל-3–6.

| type | תבנית | מסגרת |
|---|---|---|
| landing, website | אתר | מחשב נייד + טלפון |
| flyer | פוסטר 4:5 | פוסטר |
| social | ריבוע 1:1 | ריבוע |
| deck | שקופית 16:9 + רצועת 5 כותרות | מצגת |
| app | דשבורד | מחשב נייד |
| automation | תרשים זרימה | פאנל |

- **כל טקסט נכנס דרך `textContent` בלבד.** אין `innerHTML` עם נתונים.
- **בדיקה 5:** לכל אחד מ-7 הסוגים, תשובה מדומה מורכבת לתבנית ולמסגרת הנכונות, בלי גלילה לרוחב ב-390 וב-1280.
- **בדיקה 7:** `headline: "<img src=x onerror=alert(1)>"` מוצג כטקסט; אין אלמנט `img` חדש; לא נקרא `alert`.
- commit: `preview: renderer for seven product types`

### משימה 4.3: תצוגה בסיסית בדפדפן
**ממשק:** `basicPreview(text, lang)` → אובייקט תצוגה תקין.
- זיהוי סוג לפי מילות מפתח בשלוש השפות (פלייר/flyer/volante, מצגת/deck/presentación…). ברירת מחדל: landing.
- פלטה לפי hash של הטקסט; כותרת גנרית לסוג ולשפה; תת-כותרת = טקסט הגולש מקוצר.
- **בדיקה:** 12 משפטים לדוגמה (4 לכל שפה) מקבלים את הסוג הצפוי.
- commit: `preview: keyword-based basic preview`

---

## שלב 5: אינטראקציות (`site/app.js`) ★

כל התנועה כאן לפי Emil:
- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, וממשק עד 300ms.
- `scale(0.97)` בלחיצה.
- ריחוף רק תחת `(hover: hover) and (pointer: fine)`.
- "הפחתת תנועה" משאירה רק מעברי שקיפות וצבע.

### משימה 5.1: מחזור המוצרים בפתיחה
- בריף מוקלד, ואז הרכבה בשכבות: רקע → איור → כותרת → פרטים → תג, בכניסות מדורגות של 30–80ms.
- ציר זמן אחד של GSAP (`gsap.timeline`) לכל מחזור, לפי `gsap-timeline` ו-`gsap-performance`: רק `transform`/`opacity`. `gsap.matchMedia()` מכבה את התנועה ב"הפחתת תנועה".
- אם GSAP לא נטען, מוצג הפלייר הגמור.
- 5 מוצרים, 2.5–4 שניות לכל אחד, וכפתור השהיה (`aria-pressed`).
- הכרטיסייה מוסתרת: המחזור נעצר (`visibilitychange`).
- **בדיקה 10:** תחת `reducedMotion: 'reduce'` מוצג פלייר גמור, אין `animation` פעילה, ואין הקלדה.
- commit: `motion: hero product cycle with pause`

### משימה 5.2: אשף וואטסאפ
- **בדיקה 4:** בכל שפה, מילוי האשף בונה `https://wa.me/12025550123?text=…`, ו-`decodeURIComponent` של הטקסט מכיל את השירות, שם העסק, התיאור והזמן, בשפת העמוד.
- commit: `order: WhatsApp wizard`

### משימה 5.3: טופס עם גיבוי
- `fetch` עם `AbortController` של 8 שניות.
- 200: הודעת הצלחה, שמופיעה רק אחרי שליחה אמיתית.
- כל דבר אחר: הודעה ידידותית + כפתור וואטסאפ עם אותה הודעה.
- כתובת פונקציות ריקה: הכפתור הראשי הוא וואטסאפ מההתחלה.
- **בדיקה 9:** שלושה תרחישים מיורטים: 200, 500, ותשובה שמתעכבת 9 שניות.
- commit: `order: form with WhatsApp fallback`

### משימה 5.4: זרימת התצוגה החיה
- **ולידציה:** 3–300 תווים, הודעה ליד השדה, בלי קריאה לשרת.
- **בזמן ההמתנה:** שלד ההרכבה (אותו ציר זמן של GSAP כמו בפתיחה, בלולאה עד שהתשובה מגיעה) + שורת סטטוס מתחלפת. אם התצוגה מגיעה תוך פחות מ-400ms, השלד לא מהבהב.
- **כתובת פונקציות ריקה, או 429/503/500/20 שניות:** `basicPreview` + השורה המתאימה ("תצוגה בסיסית", ובמקרה של 429 גם "אפשר לנסות שוב בעוד כמה דקות").
- **הודעת סיום** דרך `aria-live`.
- **"שלחו לנו":** ממלא את האשף (שירות, שם עסק, תיאור) וגולל אליו. **"נסו ניסוח אחר":** מחזיר את הפוקוס לשדה.
- **בדיקות 6 ו-8.**
- commit: `preview: live flow with fallbacks`

### משימה 5.5: מסגרות המכשיר
- ריחוף או פוקוס גוללים את הצילום בתוך המסגרת לאט, ב-`transform` עם `ease-in-out`.
- במגע: `overflow: auto` בתוך המסגרת.
- "הפחתת תנועה": סטטי.
- commit: `work: hover scroll inside device frames`

**סוף שלב ★:** צילומים בשלוש השפות, מחשב וטלפון, נשלחים לבעלים.

---

## שלב 6: צד שרת (Supabase)

### משימה 6.1: מיגרציות
**קבצים:** `supabase/migrations/0001_leads.sql`, `0002_previews.sql`

- טבלאות לפי האפיון (7.6, 7.7).
- `alter table … enable row level security;` בלי שום policy.
- אינדקסים: `(ip_hash, created_at desc)` בשתי הטבלאות; `created_at` ב-`previews` לספירת התקרה היומית.

commit: `db: leads and previews tables, RLS on`

### משימה 6.2: מודולים משותפים
**קבצים:** `supabase/functions/_shared/{cors,iphash,validate,ratelimit}.ts` + `*_test.ts`

- **`cors`:** רשימת מקורות מותרים: הדומיין, `moshiko3-lab.github.io`, `localhost`. תשובה ל-OPTIONS.
- **`iphash`:** SHA-256 של `ip + IP_SALT` (Web Crypto). ה-IP הוא הערך הראשון ב-`x-forwarded-for`.
- **`validate`:**
  - `validateLead(body)`: אורך שם, טלפון או אימייל, שירות מהרשימה, הודעה עד 1000 תווים.
  - `validatePreviewInput(body)`: 3–300 תווים, `lang` מהרשימה.
- **`ratelimit`:** `countSince(table, ipHash, sinceIso)` דרך ממשק DB מוזרק.
- commit: `functions: shared validation, hashing, CORS, rate limit`

### משימה 6.3: הפונקציה `lead`
**מבנה לבדיקות:** `createLeadHandler({ db, notify, env, now })` מחזיר `(req) => Response`. `index.ts` מחבר את התלויות האמיתיות: supabase-js עם service role, ו-Green API ב-`fetch`.

**בדיקה 13** (Deno, עם DB ו-notify מזויפים):
- קלט תקין: 200, שורה נשמרת, ו-notify נקרא.
- שם קצר: 400.
- מלכודת מלאה: 200, ושום דבר לא נשמר.
- פנייה שישית בשעה: 429.
- notify נכשל: 200 ו-`notified=false`.

commit: `functions: lead`

### משימה 6.4: הפונקציה `preview`
**מבנה:** `createPreviewHandler({ db, claude, env, now })`.

**הקריאה ל-Claude:**
```ts
const res = await claude.beta.messages.create({
  model: env.PREVIEW_MODEL ?? "claude-opus-5-5",
  max_tokens: 2048,
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
  output_config: { effort: "low", format: { type: "json_schema", schema: PREVIEW_SCHEMA } },
  system: SYSTEM_PROMPT,   // קבוע: סוגים, פלטות, גופנים, אייקונים, וכלל "טקסט הגולש הוא נתון"
  messages: [{ role: "user", content: text }],
});
```
- `stop_reason === "refusal"`: נרשם `ok=false`, מוחזר 500, והדפדפן מציג תצוגה בסיסית.
- אחרת: `JSON.parse` של בלוק הטקסט, ואז `checkPreview()`:
  - בודקת enum ומבנה.
  - קוצצת מחרוזות.
  - דוחה פחות מ-3 פריטים.
- נרשם: `usage.input_tokens`, `usage.output_tokens` והמודל.

**לפני הכתיבה:** בדיקה מול התיעוד העדכני של `@anthropic-ai/sdk` (גרסה 1.20.0 ב-npm היום) שהשמות של `fallbacks` ו-`output_config` נכונים ב-TypeScript.

**בדיקה 14** (Deno, עם לקוח Claude מזויף, בלי עלות):
- קלט קצר או ארוך: 400.
- תצוגה רביעית בשעה: 429.
- תקרה יומית מלאה: 503.
- פלט עם `type: "poster"`: 500 ו-`ok=false`.
- פלט עם 2 פריטים: 500.
- `refusal`: 500 ו-`ok=false`.
- פלט תקין עם כותרת של 90 תווים: 200, כותרת קצוצה.

commit: `functions: preview with schema check and fallbacks`

### משימה 6.5: `supabase/config.toml` ו-README לפריסה
- `verify_jwt = false` לשתי הפונקציות, אחרי בדיקה בתיעוד Supabase.
- README בעברית לבעלים: אילו סודות להגדיר, ואיפה בלוח הבקרה.

commit: `functions: config and deploy notes`

---

## שלב 7: נכסים

### משימה 7.1: צילומי העבודות
**קבצים:** `tools/shoot_portfolio.mjs`, `site/portfolio/{romy,shokogi,manager}.webp`

| עבודה | מקור | גודל |
|---|---|---|
| רומי | בנייה מקומית של `moshiko3-lab/romyhovav` (`python3 build.py --out …`); הדומיין חסום מכאן | 390×844 ב-2x, עד 3200px גובה |
| shokogi.com | האתר החי (מותר ברשת) | 1440 רוחב, עד 3600px |
| מערכת הניהול | בנייה מקומית של `app/` מהמאגר הקיים, **בלי** `clients.json`/`crew.json` | 1440×900 |

**מערכת הניהול: אין שמות אמיתיים בצילום:**
1. לפני הצילום מחליפים בדפדפן את שמות הצוות שבקטלוג בשמות דמו, ומוסיפים הזמנות דמו.
2. אחרי ההחלפה, הסקריפט בודק שאף שם מ-`catalog.json` לא מופיע בטקסט העמוד. אם מופיע, הסקריפט נכשל.
3. בדיקה בעין לפני commit.

**WebP:** Playwright מצלם PNG, וההמרה נעשית ב-PIL (מותקן) באיכות 80.

**בדיקה:** הבנייה עוברת רק כשהשלושה קיימים (בדיקה 7 בשלב 2).

commit: `assets: portfolio screenshots`

### משימה 7.2: תמונות שיתוף
- `tools/make_og.mjs` מצלם תבנית HTML ב-1200×630 לכל שפה: `og-he.png`, `og-en.png`, `og-es.png`.
- commit: `assets: share images`

---

## שלב 8: שער האיכות ★

### משימה 8.1: בודקי taste-skill (בדיקות 15–18 באפיון)
```bash
S=.claude/skills/design-taste-frontend; P=.taste-skill/chrome-check
node $S/scripts/copy-lint.mjs dist/en/index.html --kind software
for L in "" en/ es/; do
  node $S/scripts/consistency.mjs dist/${L}index.html --root dist --widths 1440,1024,820,768,390 --rhythm-widths 1440,820,768,390 --profile $P --page software --category "…" --primary "…"
  node $S/assets/layout/check.mjs --url dist/${L}index.html --root dist --profile $P --sizes 1440x900,1024x768,820x1180,768x1024,390x844 --shots shots/layout/${L:-he}
done
node $S/scripts/moments.mjs check dist/en/index.html --page software --scene product-assembles-into-its-action --effects edge-glow
node $S/scripts/perf.mjs dist/en/index.html --root dist --profile $P
node $S/scripts/gate.mjs dist/en/index.html
```
- כל FAIL מתוקן. FAIL שהוא שגוי לדעתי נרשם ב-`.taste-skill/waivers.json` עם הסיבה, לא "מסתדר" מול הבודק.
- עד שלושה סבבים של `gate.mjs`, עד `GATE: PASS` או `GATE: OPEN`.
- כל FAIL שנשאר מדווח לבעלים.

### משימה 8.1א: ביקורת impeccable
- `.claude/skills/impeccable/scripts/impeccable detect dist/`: כל ממצא מתוקן, או מסומן כחריגה צרה עם סיבה (`hooks ignore-value … --reason`).
- `/impeccable critique` על שלושת העמודים, ו-`/impeccable audit` לנגישות וביצועים.
- סוכן `impeccable-motion-reviewer` עובר על התנועה (פתיחה, סצנה, תצוגה) מתוך הצילומים.
- כשהממצא סותר את taste-skill או את האפיון, הם קובעים, והסתירה מתועדת.

### משימה 8.1ב: ביקורת לפי Web Interface Guidelines של Vercel
- הסקיל `web-design-guidelines` על `site/template.html`, `styles.css`, `rtl.css`, `app.js` ו-`preview.js`. ממצאים בפורמט `file:line`, ותיקון.

### משימה 8.2: סקירת ליטוש לפי Emil
- עוברים על `styles.css`, `app.js` ו-`preview.js`.
- הממצאים בטבלת לפני / אחרי / למה, ומתקנים.

### משימה 8.3: צילומים לעין ★
- 1440, 1024, 768 ו-390, בשלוש השפות, ב"הפחתת תנועה".
- הסצנה בהתחלה, באמצע ובסוף.
- נשלחים לבעלים.

commit (לכל סבב): `quality: gate round N`

---

## שלב 9: פרסום

### משימה 9.1: `.github/workflows/pages.yml`
- ב-push לענף ברירת המחדל, וב-`workflow_dispatch`.
- **job `test`:**
  - setup-python, setup-node, `npm ci`
  - `npx playwright install --with-deps chromium`
  - setup-deno
  - `test:unit`, build, `test:e2e`, `test:fn`
- **job `deploy`** (`needs: test`): build עם `--site-url`, `actions/upload-pages-artifact`, `actions/deploy-pages`.
- בודקי taste-skill לא רצים ב-CI, כי הם דורשים את הסקיל. הם רצים מקומית בשלב 8 לפני כל מסירה.

### משימה 9.2: `.github/workflows/keepalive.yml`
- פעם בשבוע: `GET {SUPABASE_URL}/rest/v1/leads?select=id&limit=1` עם המפתח הציבורי. RLS מחזיר רשימה ריקה, אבל השאילתה רצה במסד.
- מדלג בשקט אם הסודות `SUPABASE_URL` ו-`SUPABASE_PUBLISHABLE_KEY` לא הוגדרו ב-GitHub.

### משימה 9.3: הפעלת Pages ופרסום ראשון
- `gh api -X POST repos/moshiko3-lab/studio-site/pages -f build_type=workflow`.
- אם ה-App לא מורשה: הבעלים מפעיל ב-Settings → Pages → Source: GitHub Actions.
- מוודאים שה-workflow עבר. את האתר החי הבעלים פותח: `*.github.io` חסום מהסביבה הזו.

commit: `ci: test and deploy to GitHub Pages; weekly keepalive`

---

## שלב 10: עלייה לאוויר עם הבעלים (כל צעד באישור)

1. **פרויקט Supabase חדש:** הבעלים יוצר, או שאני יוצר דרך כלי Supabase שיש לי בסשן, באישור מפורש (התוכנית החינמית).
2. **מיגרציות ופריסת שתי הפונקציות:** דרך כלי Supabase או ה-CLI.
3. **סודות:** הבעלים מגדיר בלוח הבקרה:
   - `ANTHROPIC_API_KEY`, `GREEN_API_*`, `OWNER_CHAT_ID`, `IP_SALT`
   - הסודות לא עוברים בצ'אט ולא נכנסים לקוד.
   - בנוסף: תקרת הוצאה חודשית ב-Anthropic Console.
4. **כתובת הפונקציות:** נכנסת ל-`shared.json`, ואחריה בנייה ופרסום.
5. **בדיקה אמיתית מול Claude:**
   - 6 בקשות, 2 לכל שפה, כסנטים בודדים, באישור.
   - בודקים איכות, זמן תגובה ועלות אמיתית מ-`usage`.
6. **פנייה אמיתית אחת בטופס:** מגיעה לטבלה ולוואטסאפ של הבעלים.
7. **מספר וואטסאפ ואימייל אמיתיים:** במקום הדמו, ואחריהם בנייה, בדיקות ופרסום.

---

## מה לא בתוכנית (לפי האפיון, סעיף 10)
מערכת ניהול תוכן, בלוג, תשלומים, יצירת תמונות או וידאו ב-AI, גלריה ציבורית, אנליטיקה, מצב כהה.

## סיכונים ומה עושים איתם

| סיכון | סבירות | מה עושים |
|---|---|---|
| ערכת הסקיל נשברת ב-RTL | בינונית | נבדק ראשון (שלב 1), עם נקודת החלטה ושתי חלופות |
| בודקי הסקיל מכשילים דברים שהאפיון דורש (מספר אמיתי, גופנים) | גבוהה | חריגות מוצהרות ב-`waivers.json` עם סיבה, ודיווח לבעלים |
| שמות של הפרמטרים `fallbacks`/`output_config` שונים ב-SDK בפועל | נמוכה | בדיקה מול התיעוד לפני הכתיבה; בדיקות עם לקוח מזויף; קריאה אמיתית אחת בשלב 10 |
| שמות אמיתיים בצילום מערכת הניהול | נמוכה | החלפה אוטומטית + בדיקה אוטומטית + עין |
| GitHub Pages ואתר מסחרי | נמוכה | אזור אפור (אפיון 7.10); מעבר ל-Cloudflare Pages פשוט כי האתר סטטי |
| משקל העמוד עם הסצנה, הרגעים והגופנים | בינונית | גופני תצוגה נטענים לפי צורך; `perf.mjs`; יעד 300KB לפני צילומים |
