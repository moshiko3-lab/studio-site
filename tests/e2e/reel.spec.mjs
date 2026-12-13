// The screens reel in the hero: after the visitor writes, four screens of the product are built one after another,
// with a tab for each. During the build the tabs wait and "show all" ends it; after it the tabs, the arrow keys and
// the next button move between screens. Under reduced motion every screen is ready at once.
import { test, expect } from '@playwright/test';

// the test build names a functions URL that does not exist: refuse it at once, so the basic page is drawn
async function ask(page, words, path = '/') {
  await page.route(url => url.hostname === 'fn.test.invalid', route => route.abort());
  await page.goto(path);
  await page.locator('#hero-try').fill(words);
  await page.locator('.hero-try__go').click();
  await expect(page.locator('[data-hero-reel]')).toBeVisible({ timeout: 15000 });
}

const tabs = page => page.locator('[data-reel-steps] [role="tab"]');
const shown = page => page.locator('[data-hero-product] > .pd');

test('four tabs wait while the screens are built, and "show all" makes them ready', async ({ page }) => {
  await ask(page, 'מספרה לגברים בחיפה');
  await expect(tabs(page)).toHaveCount(4);
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  await expect(tabs(page).nth(1)).toBeDisabled();
  await expect(page.locator('[data-reel-label]')).toContainText('בונה מסך');
  const skip = page.locator('[data-reel-skip]');
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(skip).toBeHidden();
  await expect(page.locator('[data-reel-label]')).toContainText('4 מסכים מוכנים');
  for (let i = 0; i < 4; i++) await expect(tabs(page).nth(i)).toBeEnabled();
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  await expect(shown(page)).toHaveCount(1);
  // the WhatsApp order row is there from the start
  await expect(page.locator('[data-yours-note]')).toBeVisible();
});

test('a tab, the arrow keys (left is next in Hebrew) and the next button move between screens', async ({ page }) => {
  await ask(page, 'מספרה לגברים בחיפה');
  await page.locator('[data-reel-skip]').click();
  const first = await shown(page).getAttribute('class');
  await tabs(page).nth(2).click();
  await expect(tabs(page).nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(shown(page)).toHaveCount(1);
  expect(await shown(page).getAttribute('class')).not.toBe(first);
  await tabs(page).nth(2).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs(page).nth(3)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs(page).nth(3)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  // next wraps from the last screen to the first (the phone hides the arrows)
  const next = page.locator('[data-reel-next]');
  if (await next.isVisible()) {
    await page.keyboard.press('End');
    await next.click();
    await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  }
});

test('in English the right arrow is next', async ({ page }) => {
  await ask(page, 'a barber shop in Haifa', '/en/');
  await page.locator('[data-reel-skip]').click();
  await tabs(page).first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
});

test('under reduced motion every screen is ready at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ask(page, 'מספרה לגברים בחיפה');
  await expect(page.locator('[data-reel-skip]')).toBeHidden();
  for (let i = 0; i < 4; i++) await expect(tabs(page).nth(i)).toBeEnabled();
  await expect(shown(page)).toHaveCount(1);
});

test('a second wording starts a new reel', async ({ page }) => {
  await ask(page, 'מספרה לגברים בחיפה');
  await page.locator('[data-reel-skip]').click();
  await page.locator('#hero-try').fill('מאפייה בתל אביב');
  await page.locator('.hero-try__go').click();
  await expect(page.locator('[data-reel-skip]')).toBeVisible({ timeout: 15000 });
  await expect(tabs(page)).toHaveCount(4);
  await expect(tabs(page).nth(1)).toBeDisabled();
});
