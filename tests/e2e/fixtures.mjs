// Every browser test starts with the entrance already seen this session (render.py head_home), so it meets
// the page itself, as a visitor does after the first load. The entrance's own test asks for it (?intro).
import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => { try { sessionStorage.setItem('mo-intro', '1'); } catch { /* storage refused */ } });
    await use(context);
  },
});
export { expect };
