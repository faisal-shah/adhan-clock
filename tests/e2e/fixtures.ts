import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/** Fixed current conditions: the tests never reach Open-Meteo, which rate-limits shared CI runners. */
const FORECAST = { current: { temperature_2m: 18, weather_code: 1, is_day: 1 } };

export const test = base.extend<{ weather: void }>({
  weather: [
    async ({ page }, use) => {
      await page.route('**/api.open-meteo.com/**', (r) => r.fulfill({ json: FORECAST }));
      await use();
    },
    { auto: true },
  ],
});
