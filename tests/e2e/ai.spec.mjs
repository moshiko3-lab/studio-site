// The live preview written by Claude (route A) on claude.ai: the artifact's `sample` capability is faked here
// (the real one exists only inside a Claude viewer). What the visitor writes is sent with the brief, Claude's
// answer is what gets drawn, its headline shows on the desk's screen while it streams, and a refusal or a
// failure still ends in a page: the basic one, with the note only when the AI failed.
import { test, expect } from '@playwright/test';

const REPLY = {
  type: 'landing', lang: 'he', palette: 'p2', fonts: 'f1', icon: 'scissors',
  business: 'מספרת הנמל', headline: 'תספורת חדה, בלי לחכות בתור', sub: 'מספרה לגברים בחיפה: תספורת, זקן ותור בוואטסאפ.',
  cta: 'לקביעת תור', badge: 'פתוח גם בערב',
  items: [{ title: 'תספורת קלאסית', text: 'מספריים ומכונה, לפי הפנים שלכם', icon: 'scissors' },
    { title: 'עיצוב זקן', text: 'קווים נקיים ומגבת חמה', icon: 'star' },
    { title: 'תור בוואטסאפ', text: 'שולחים הודעה ומקבלים שעה', icon: 'message-circle' }],
};

// mode: 'answer' (the reply above), or an error code the fake rejects with. The page is served as the artifact
// is, with no functions URL (the test build has one, and a server answer would come first)
async function fake(page, mode) {
  await page.route(url => url.pathname === '/', async route => {
    const res = await route.fetch();
    const body = (await res.text()).replace(/"functionsUrl":"[^"]*"/, '"functionsUrl":""');
    await route.fulfill({ response: res, body });
  });
  await page.addInitScript(([reply, mode]) => {
    window.__asked = [];
    const sample = async () => ({ text: '', truncated: false });
    sample.json = async (input, opts = {}) => {
      window.__asked.push({ input, tier: opts.modelTier });
      if (mode !== 'answer') throw { code: mode, message: 'fake' };
      opts.onText?.({ text: '{"type":"landing","headline":"תספורת חדה, בלי', delta: '' });
      await new Promise(r => setTimeout(r, 400));
      return reply;
    };
    window.claude = { use: async name => (name === 'sample' ? sample : null) };
  }, [REPLY, mode]);
}

async function ask(page, words) {
  await page.goto('/');
  await page.locator('#hero-try').fill(words);
  await page.locator('.hero-try__go').click();
  await expect(page.locator('[data-hero-product] .pd')).toBeVisible({ timeout: 15000 });
}

test('Claude\'s answer is drawn, and the brief carried the visitor\'s words', async ({ page }) => {
  await fake(page, 'answer');
  await ask(page, 'מספרה לגברים בחיפה');
  const product = page.locator('[data-hero-product] .pd');
  await expect(product).toContainText(REPLY.headline);
  await expect(product).toContainText(REPLY.business);
  await expect(product).toHaveAttribute('data-palette', 'p2');
  await expect(product.locator('img.pd-photo')).toHaveAttribute('data-photo', 'scissors');
  const asked = await page.evaluate(() => window.__asked);
  expect(asked).toHaveLength(1);
  expect(asked[0].tier).toBe('default');
  expect(asked[0].input).toContain('<<<VISITOR\nמספרה לגברים בחיפה\nVISITOR>>>');
  // the headline as it streamed stayed on the desk's screen
  await expect(page.locator('[data-desk-write]')).toHaveText('תספורת חדה, בלי');
  await expect(page.locator('[data-yours-note]')).not.toContainText('AI');
});

test('a viewer who says no to Claude gets the basic page, with no note about the AI', async ({ page }) => {
  await fake(page, 'not_granted');
  await ask(page, 'מספרה לגברים בחיפה');
  await expect(page.locator('[data-hero-product] .pd')).not.toContainText(REPLY.headline);
  await expect(page.locator('[data-yours-note]')).not.toContainText('AI');
  // asked once; a second wording does not ask again in this view
  await page.locator('#hero-try').fill('מאפייה בתל אביב');
  await page.locator('.hero-try__go').click();
  await expect(page.locator('[data-yours-note]')).toBeVisible();
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => window.__asked.length)).toBe(1);
});

test('when Claude fails, the basic page comes with the note', async ({ page }) => {
  await fake(page, 'upstream_error');
  await ask(page, 'מספרה לגברים בחיפה');
  await expect(page.locator('[data-yours-note]')).toContainText('AI');
});
