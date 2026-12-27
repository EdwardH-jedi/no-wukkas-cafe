// Friday with the whole menu, in a real browser: every drink the week unlocks can be rung up, made
// and handed over, and the shift runs through to its report. Same bot as weekUi.spec.ts.
// MENU_SHOTS=<dir> keeps a screenshot of each drink at each step. MENU_FAST=<n> skips the 3D
// drawing (software GL runs the game clock at a third of its speed) and plays at n× time.

import { expect, test } from '@playwright/test';
import { playShift, readSave, setTimeScale } from './helpers/weekBot';

const SHOTS = process.env.MENU_SHOTS;

const monday = {
  customers: 6,
  ordersCompleted: 6,
  correctOrders: 6,
  walkouts: 0,
  avgServeSeconds: 40,
  satisfaction: 80,
  tipsCents: 450,
  wasted: 0,
  grade: 'good',
};

const friday = {
  version: 3,
  createdAt: '2026-12-27T00:00:00.000Z',
  seed: Number(process.env.MENU_SEED ?? 4),
  difficulty: 'easy',
  week: 1,
  shift: 4,
  unlockedDrinks: ['flatWhite', 'longBlack', 'cappuccino', 'latte', 'piccolo', 'icedLongBlack'],
  upgrades: ['docketRail', 'grinder', 'steamWand'],
  regulars: {},
  reports: [0, 1, 2, 3].map((shift) => ({ week: 1, shift, summary: monday })),
  cents: 450,
};

test('Friday: the whole menu, from the title to the report', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (!localStorage.getItem('nwc.save.v2')) localStorage.setItem('nwc.save.v2', s);
    localStorage.setItem('nwc.listen', JSON.stringify({ difficulty: 'easy' }));
  }, JSON.stringify(friday));
  if (process.env.MENU_FAST)
    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype;
      gl.drawElements = gl.drawArrays = () => undefined;
      gl.drawElementsInstanced = gl.drawArraysInstanced = () => undefined;
    });
  await page.goto('/?voice=0');
  await page.locator('#title button[data-act="shifts"]').click();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/00-week.png` });
  await page.locator('.shift-select button[data-shift="4"]').click();
  await setTimeScale(page, Number(process.env.MENU_FAST ?? 1));
  const seen = new Set<string>();
  const { end, log } = await playShift(page, {
    timeout: 840_000,
    at: async (m, s) => {
      const making = s.customers.find((c) => c.state === 'waiting');
      const drink = s.ready?.type ?? making?.heard?.type ?? 'none';
      const k = `${m}-${drink}-${m === 'ice' ? s.ice : ''}`;
      if (!SHOTS || seen.has(k)) return;
      seen.add(k);
      await page.screenshot({ path: `${SHOTS}/${String(seen.size).padStart(2, '0')}-${k}.png` });
    },
  });
  if (SHOTS) {
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/99-report.png` });
  }
  console.log(log.join('\n'));
  console.log(JSON.stringify(end.summary), JSON.stringify(end.records));
  expect(errors).toEqual([]);
  expect(end.summary?.customers).toBeGreaterThan(0);
  expect(end.records.length).toBeGreaterThan(0);
  expect((await readSave(page)).reports.length).toBe(5);
});
