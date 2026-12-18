import { expect, test } from '@playwright/test';

// VR prototype smoke test (docs/VR-PLAN.md §6 item 6): without a headset, vr.html?auto=1 lets the
// bot play the whole loop with simulated hands through grab.ts and core/vrBar, and must reach a
// served, scored flat white.
test('VR desktop preview: the bot grinds, brews, pours and serves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/vr.html?auto=1');
  await page.waitForFunction(() => 'bar' in ((window as unknown as { __vr?: object }).__vr ?? {}));
  await page.waitForFunction(
    () => (window as unknown as { __vr: { bar: { result: unknown } } }).__vr.bar.result !== null,
    undefined,
    { timeout: 150_000, polling: 500 },
  );
  const r = await page.evaluate(() => {
    const v = (
      window as unknown as {
        __vr: {
          bar: { result: { attempt: { total: number; valid: boolean } }; cupEspresso: number };
          drawCalls(): number;
        };
      }
    ).__vr;
    return { ...v.bar.result.attempt, cupEspresso: v.bar.cupEspresso, calls: v.drawCalls() };
  });
  expect(r.valid).toBe(true);
  expect(r.total).toBeGreaterThanOrEqual(60);
  expect(r.cupEspresso).toBeGreaterThan(20);
  expect(r.calls).toBeLessThan(100);
  expect(errors).toEqual([]);
});
