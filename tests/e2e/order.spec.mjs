// The order section (order.js). Test 4: in every language the wizard opens WhatsApp with its message, in the
// page's language, holding the service, the business, the description and the time. Test 9: the form against
// the `lead` function, answered 200, 500, and not in time; and without a functions address it goes to WhatsApp.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const text = lang => JSON.parse(readFileSync(new URL(`../../content/${lang}.json`, import.meta.url), 'utf8'));
const NUMBER = JSON.parse(readFileSync(new URL('../../content/shared.json', import.meta.url), 'utf8')).whatsapp;

// window.open is caught: the address it was given is kept, and no tab opens
async function catchOpen(page) {
  await page.addInitScript(() => { window.__opened = []; window.open = url => { window.__opened.push(url); return {}; }; });
}
const opened = async page => (await page.evaluate(() => window.__opened)).map(u => {
  const url = new URL(u);
  return { host: url.host, path: url.pathname, text: url.searchParams.get('text') };
});

for (const [lang, path] of [['he', '/'], ['en', '/en/'], ['es', '/es/']]) {
  test(`${path}: the wizard opens WhatsApp with its message in the page's language`, async ({ page }) => {
    const W = text(lang).order.wizard;
    await catchOpen(page);
    await page.goto(path + '#order');
    const wizard = page.locator('[data-wizard]');
    const service = wizard.locator('label.chip').first();
    const serviceName = (await service.textContent()).trim();
    await service.click();
    await wizard.locator('[name="business"]').fill('Studio Test');
    await wizard.locator('[name="description"]').fill('A new site for the studio');
    await wizard.locator('label.chip', { hasText: W.when.month }).click();
    // the message writes itself on the phone beside it
    await expect(page.locator('[data-wizard-preview]')).toContainText('Studio Test');
    await wizard.locator('[type="submit"]').click();
    const [wa] = await opened(page);
    expect(wa.host).toBe('wa.me');
    expect(wa.path).toBe(`/${NUMBER}`);
    for (const part of [serviceName, 'Studio Test', 'A new site for the studio', W.when.month]) expect(wa.text).toContain(part);
    expect(wa.text).toContain(text(lang).wa.template.split('\n')[0]);
  });
}

test('the wizard names what is missing and opens nothing', async ({ page }) => {
  await catchOpen(page);
  await page.goto('/#order');
  const wizard = page.locator('[data-wizard]');
  await wizard.locator('[type="submit"]').click();
  for (const id of ['wz-service-err', 'wz-business-err', 'wz-description-err']) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(wizard.locator('[name="service"]').first()).toBeFocused();
  expect(await opened(page)).toHaveLength(0);
  // a fixed field clears its line as it is typed in
  await wizard.locator('[name="business"]').fill('Studio Test');
  await expect(page.locator('#wz-business-err')).toBeHidden();
});

async function fillForm(page) {
  const form = page.locator('[data-lead]');
  await form.locator('[name="name"]').fill('Dana Test');
  await form.locator('[name="contact"]').fill('dana@example.com');
  await form.locator('[name="service"]').selectOption('deck');
  await form.locator('[name="message"]').fill('Ten slides for a pitch');
  return form;
}

test('the form: 200 says it was received, and only then', async ({ page }) => {
  const F = text('he').order.form;
  let sent = null;
  await page.route(url => url.pathname.endsWith('/lead'), async route => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await page.goto('/#order');
  const form = await fillForm(page);
  await form.locator('[type="submit"]').click();
  await expect(form.locator('[data-form-status]')).toHaveText(F.sent);
  expect(sent).toMatchObject({ name: 'Dana Test', contact: 'dana@example.com', service: 'deck', message: 'Ten slides for a pitch', lang: 'he', website: '' });
  await expect(form.locator('[name="name"]')).toHaveValue('');
  await expect(form.locator('.lead-form__wa')).toHaveCount(0);
});

test('the form: a 500 offers the same words on WhatsApp', async ({ page }) => {
  const F = text('he').order.form;
  await page.route(url => url.pathname.endsWith('/lead'), route => route.fulfill({ status: 500, body: '{"error":"server"}' }));
  await page.goto('/#order');
  const form = await fillForm(page);
  await form.locator('[type="submit"]').click();
  await expect(form.locator('[data-form-status]')).toHaveText(F.failed);
  const wa = form.locator('.lead-form__wa');
  await expect(wa).toBeVisible();
  const href = new URL(await wa.getAttribute('href'));
  expect(href.host).toBe('wa.me');
  expect(href.searchParams.get('text')).toContain('Dana Test');
  expect(href.searchParams.get('text')).toContain('Ten slides for a pitch');
  // the words stay in the form
  await expect(form.locator('[name="name"]')).toHaveValue('Dana Test');
});

test('the form: no answer in 8 seconds counts as not sent', async ({ page }) => {
  test.setTimeout(30000);
  const F = text('he').order.form;
  await page.route(url => url.pathname.endsWith('/lead'), async route => {
    await new Promise(r => setTimeout(r, 9000));
    await route.fulfill({ status: 200, body: '{"ok":true}' }).catch(() => {});
  });
  await page.goto('/#order');
  const form = await fillForm(page);
  await form.locator('[type="submit"]').click();
  await expect(form.locator('[data-form-status]')).toHaveText(F.sending, { timeout: 3000 });
  await expect(form.locator('[data-form-status]')).toHaveText(F.failed, { timeout: 9000 });
  await expect(form.locator('.lead-form__wa')).toBeVisible();
});

test('the form checks its fields before anything is sent', async ({ page }) => {
  let calls = 0;
  await page.route(url => url.pathname.endsWith('/lead'), route => { calls++; return route.fulfill({ status: 200, body: '{}' }); });
  await page.goto('/#order');
  const form = page.locator('[data-lead]');
  await form.locator('[name="contact"]').fill('not a contact');
  await form.locator('[type="submit"]').click();
  for (const id of ['lf-name-err', 'lf-contact-err', 'lf-service-err']) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(form.locator('[name="name"]')).toBeFocused();
  expect(calls).toBe(0);
});

test('without a functions address the form goes to WhatsApp', async ({ page }) => {
  await catchOpen(page);
  await page.route(url => url.pathname === '/', async route => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/data-endpoint="[^"]*"/, 'data-endpoint=""') });
  });
  await page.goto('/#order');
  const form = await fillForm(page);
  await form.locator('[type="submit"]').click();
  const [wa] = await opened(page);
  expect(wa.host).toBe('wa.me');
  expect(wa.text).toContain('Dana Test');
  await expect(form.locator('[data-form-status]')).toHaveText(text('he').order.wizard.hint);
});

test('after a preview in the hero, the wizard holds its service and their words, and the message quotes them', async ({ page }) => {
  await catchOpen(page);
  await page.route(url => url.hostname === 'fn.test.invalid', route => route.abort());
  await page.goto('/');
  await page.locator('#hero-try').fill('מצגת משקיעים לאפליקציית כושר');
  await page.locator('.hero-try__go').click();
  await expect(page.locator('[data-hero-reel]')).toBeVisible({ timeout: 15000 });
  const wizard = page.locator('[data-wizard]');
  await expect(wizard.locator('[name="service"][value="deck"]')).toBeChecked();
  await expect(wizard.locator('[name="description"]')).toHaveValue('מצגת משקיעים לאפליקציית כושר');
  await wizard.locator('[name="business"]').fill('סטודיו כוח');
  await wizard.locator('[type="submit"]').click();
  const [wa] = await opened(page);
  expect(wa.text).toContain(text('he').wa.from_preview.split('{prompt}')[0].trim());
  expect(wa.text).toContain('סטודיו כוח');
});
