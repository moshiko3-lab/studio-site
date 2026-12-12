// Browser tests run against the built site in dist/.
// The build points the page at a functions URL that no real server answers;
// every test intercepts it with page.route, so nothing leaves the machine.
import { defineConfig } from '@playwright/test';

export const FUNCTIONS_URL = 'https://fn.test.invalid/functions/v1';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
  },
  webServer: {
    // --allow-missing-images until phase 7 brings the portfolio screenshots (tests/e2e/shell.spec.mjs, PENDING_IMAGES)
    command: `python3 build.py --allow-missing-images --functions-url ${FUNCTIONS_URL} && python3 -m http.server 4173 --bind 127.0.0.1 -d dist`,
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
