# צד השרת: Supabase

שתי פונקציות ושתי טבלאות:

| פונקציה | מה היא עושה | מה היא מחזירה לדפדפן |
|---|---|---|
| `preview` | התצוגה החיה: שולחת את התיאור של הגולש ל-Claude ‏(`claude-opus-5-5`), בודקת את התשובה ושומרת שורה ב-`previews` | ‏200 עם התצוגה · 400 קלט שגוי · 429 מכסת הגולש לשעה · 503 התקרה היומית · 500 תקלה או סירוב. בכל מה שאינו 200 הדפדפן מציג תצוגה בסיסית |
| `lead` | טופס ההזמנה: שומר את הפנייה ב-`leads` ושולח לכם הודעת וואטסאפ דרך Green API | ‏200 ‏`{ok:true}` · 400 · 429 · 500. בכל מה שאינו 200 הדפדפן מציע כפתור וואטסאפ עם אותה הודעה |

בשתי הטבלאות RLS מופעל בלי שום מדיניות: המפתח הציבורי לא קורא ולא כותב כלום, ורק הפונקציות (במפתח הסודי) ניגשות אליהן. כתובות IP לא נשמרות, רק גיבוב SHA-256 שלהן עם מלח סודי.

## פריסה, צעד אחר צעד

צריך: Node.js (בשביל `npx`), וחשבון ב-supabase.com. הפקודות רצות מתיקיית המאגר.

1. **פרויקט חדש:** בלוח הבקרה של Supabase: ‏New project (התוכנית החינמית מספיקה). פרויקט נפרד לסוכנות, לא זה של SHOKOGI. שמרו את ה-Project ref (מופיע בכתובת: `https://supabase.com/dashboard/project/<ref>`).
2. **התחברות וקישור:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   ```
3. **הטבלאות:**
   ```bash
   npx supabase db push
   ```
   יוצר את `leads` ו-`previews` מ-`supabase/migrations/`.
4. **הסודות:** ראו הטבלה למטה. הדרך הפשוטה: בלוח הבקרה, ‏Edge Functions ← Secrets ← Add new secret, שם וערך לכל אחד. דרך ה-CLI: כתבו את הערכים בקובץ **מחוץ למאגר** (למשל `~/marea-secrets.env`, שורה `NAME=value` לכל סוד), ואז:
   ```bash
   npx supabase secrets set --env-file ~/marea-secrets.env
   npx supabase secrets list        # מציג שמות בלבד
   ```
   מלח אקראי ל-`IP_SALT` אפשר לייצר כך: `openssl rand -hex 32`. אחרי שנקבע, לא משנים אותו (המונים לשעה יתאפסו).
5. **הפונקציות:**
   ```bash
   npx supabase functions deploy preview
   npx supabase functions deploy lead
   ```
   `supabase/config.toml` כבר מכבה בשתיהן את בדיקת ה-JWT (‏`verify_jwt = false`): הגולשים לא מחוברים ל-Supabase, וכל פונקציה שומרת על עצמה (מקורות מותרים, בדיקת קלט, מכסה לשעה ותקרה יומית).
6. **הכתובת באתר:** כתובת הפונקציות היא `https://<ref>.supabase.co/functions/v1` (בלי `/preview` בסוף; האתר מוסיף `/preview` ו-`/lead` בעצמו). או שכותבים אותה ב-`content/shared.json` בשדה `functions_url` ובונים כרגיל, או מעבירים אותה בבנייה:
   ```bash
   python3 build.py --functions-url https://<ref>.supabase.co/functions/v1
   ```
   כל עוד הכתובת ריקה, התצוגה עובדת במצב בסיסי והטופס פותח וואטסאפ.
7. **בדיקה אחת אמיתית** (עולה כמה סנטים, והשורה נכנסת לטבלה):
   ```bash
   curl -i -X POST https://<ref>.supabase.co/functions/v1/preview \
     -H 'Origin: https://moshiko3-lab.github.io' -H 'Content-Type: application/json' \
     -d '{"text":"מאפייה קטנה בחיפה, צבעים חמים","lang":"he"}'
   ```
   בלי כותרת `Origin` מותרת התשובה היא 403, גם מ-curl.
8. **תקרת הוצאה ב-Anthropic:** בהגדרות הארגון ב-Anthropic Console (Limits): תקרה חודשית לחשבון. התקרה היומית של הפונקציה שומרת מבפנים, וזו שומרת מבחוץ.

## הסודות וההגדרות

כולם נקבעים כ-Edge Function secrets (צעד 4). אף ערך לא נכנס לקוד, למאגר או לצ'אט.

| שם | חובה? | בשביל מה | ברירת מחדל |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | כן (`preview`) | מפתח API מ-Anthropic Console (API Keys) | |
| `IP_SALT` | כן (שתיהן) | המלח לגיבוב כתובות ה-IP. בלעדיו הפונקציות מחזירות 500 ולא עושות כלום | |
| `GREEN_API_ID_INSTANCE` | כן (`lead`) | מספר ה-instance מ-console.green-api.com | |
| `GREEN_API_TOKEN` | כן (`lead`) | ה-apiTokenInstance של אותו instance | |
| `OWNER_CHAT_ID` | כן (`lead`) | המספר שלכם עם קידומת מדינה, למשל `9725XXXXXXXX` (או `9725XXXXXXXX@c.us`) | |
| `GREEN_API_URL` | לא | כתובת השרת של ה-instance כפי שהיא מופיעה ב-console של Green API | `https://7107.api.greenapi.com` |
| `ALLOWED_ORIGINS` | לא | הדומיין של האתר כשיהיה, מופרד בפסיקים: `https://example.com,https://www.example.com` | רק `https://moshiko3-lab.github.io` ו-localhost |
| `PREVIEW_MODEL` | לא | המודל של התצוגה | `claude-opus-5-5` |
| `PREVIEW_DAILY_CAP` | לא | כמה תצוגות ביום לכל הגולשים יחד (נספר מחצות UTC); מעבר לזה 503 | `150` |
| `PREVIEW_HOURLY_LIMIT` | לא | תצוגות לשעה לגולש אחד | `3` (מ-`content/shared.json`) |
| `LEAD_HOURLY_LIMIT` | לא | פניות לשעה מגולש אחד | `5` (מ-`content/shared.json`) |

את אלה **לא** קובעים: Supabase נותן אותם לכל פונקציה לבד. `SUPABASE_URL`, ו-`SUPABASE_SECRET_KEYS` (המפתח הסודי החדש; אם אין, הפונקציות משתמשות ב-`SUPABASE_SERVICE_ROLE_KEY` הישן, ש-Supabase מפסיקה בסוף 2026).

אם הגדרות Green API חסרות או שההודעה נכשלה, הפנייה עדיין נשמרת (`notified = false`) והגולש מקבל 200. כדאי להציץ מדי פעם בטבלה: Table Editor ← `leads`.

## איפה רואים מה קרה

- **פניות ותצוגות:** Table Editor ← `leads` / `previews`. ב-`previews` יש לכל תצוגה את הטקסט של הגולש, התשובה, `ok`, המודל והטוקנים (לחישוב עלות: ‎$4 למיליון טוקני קלט, ‎$20 למיליון טוקני פלט ב-Opus 5.5).
- **שגיאות:** Edge Functions ← הפונקציה ← Logs.

## שינויים בקוד

- **הפרומפט והסכמה של התצוגה** באים מ-`site/brief.js` ומ-`site/preview.js`, אותם קבצים שהדפדפן מריץ. הפונקציה משתמשת בהעתק שלהם ב-`functions/_shared/site/`. אחרי כל שינוי ב-`site/brief.js`, ב-`site/preview.js`, ברשימות שב-`content/shared.json` (אייקונים, מגבלות, שירותים) או ב-`content/photos.json`:
  ```bash
  bash supabase/sync-site.sh
  npx supabase functions deploy preview
  ```
  בדיקה בשם `sync` נכשלת כל עוד ההעתק לא מעודכן.
- **בדיקות** (Deno 2, עם מסד, Claude ו-Green API מזויפים; בלי רשת ובלי עלות):
  ```bash
  deno test -A supabase/functions          # = npm run test:fn
  cd supabase/functions && deno check preview/index.ts lead/index.ts
  ```
  `deno check` מוריד את ה-SDK של Anthropic ואת supabase-js ובודק שהבקשה ל-Claude תואמת לטיפוסים של ה-SDK, שם אחר שם.
