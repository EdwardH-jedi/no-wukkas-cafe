// The title screen as the way in: the hook, the listening challenge and Day 1 on the first screen of
// a phone, nothing overlapping on wider ones, and the folded controls usable by keyboard.

import { expect, test, type Page } from '@playwright/test';

const open = async (page: Page, width: number, height: number): Promise<void> => {
  await page.setViewportSize({ width, height });
  await page.goto('/?voice=0&seed=1');
  await expect(page.locator('#title')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
};

for (const [width, height] of [
  [390, 844],
  [1024, 640],
  [1440, 900],
] as const)
  test(`the title at ${width}x${height}`, async ({ page }) => {
    await open(page, width, height);
    const listen = page.locator('#title [data-act="listen"]');
    for (const l of [page.locator('.hook'), listen, page.locator('#title [data-act="start"]')])
      await expect(l).toBeInViewport({ ratio: 1 });

    const layout = await page.locator('#title').evaluate((title) => {
      const parts = [
        ...title.querySelectorAll('h1, .hook, [data-act], #title-more, .controls summary'),
      ];
      const boxes = parts.map((e) => ({
        name: e.getAttribute('data-act') ?? (e.className || e.tagName),
        tap: e.matches('[data-act], summary'),
        // The display font is taller than its own line; that is only cut where the box clips.
        cut:
          e.scrollWidth > e.clientWidth + 1 ||
          (getComputedStyle(e).overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 1),
        r: e.getBoundingClientRect(),
      }));
      const overlaps: string[] = [];
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1))
          if (
            a.r.left < b.r.right - 1 &&
            b.r.left < a.r.right - 1 &&
            a.r.top < b.r.bottom - 1 &&
            b.r.top < a.r.bottom - 1
          )
            overlaps.push(`${a.name} × ${b.name}`);
      });
      return {
        overlaps,
        cut: boxes.filter((b) => b.cut).map((b) => b.name),
        small: boxes.filter((b) => b.tap && b.r.height < 44).map((b) => b.name),
        wide: title.scrollWidth > title.clientWidth,
        scrolls: title.scrollHeight > title.clientHeight,
      };
    });
    expect(layout).toMatchObject({ overlaps: [], cut: [], small: [], wide: false });
    if (width > 760) expect(layout.scrolls).toBe(false);
  });

test('the controls unfold by keyboard, and the challenge opens from its link', async ({ page }) => {
  await open(page, 1024, 640);
  const keys = page.locator('.controls .keys');
  await expect(keys).toBeHidden();
  await page.locator('.controls summary').focus();
  await page.keyboard.press('Enter');
  await expect(keys).toBeVisible();
  await page.keyboard.press('Space');
  await expect(keys).toBeHidden();
  // Enter on the fold did not start the trial behind it.
  await expect(page.locator('#title')).toBeVisible();

  await page.locator('#title [data-act="listen"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-listen-screen]')).toBeVisible();
  expect(new URL(page.url()).search).toBe('?listen');
});
