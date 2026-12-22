// The daily listening challenge (?listen) in a real browser with a stand-in voice: it opens without
// the café, plays through by keyboard, and never strands a device that can't speak.
// LISTEN_SHOTS=<dir> also writes screenshots of each screen there.

import { expect, test, type Page } from '@playwright/test';

type VoiceKind = 'speaks' | 'missing' | 'silent' | 'neverStarts';

/** Replace the browser's speech. 'silent' ends a line without ever starting it; 'neverStarts' does
 *  nothing at all. */
async function stubVoice(page: Page, kind: VoiceKind): Promise<void> {
  await page.addInitScript((k) => {
    const w = window as unknown as Record<string, unknown>;
    w.__said = [];
    w.__gl = 0;
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      if (String(a[0]).startsWith('webgl')) w.__gl = (w.__gl as number) + 1;
      return (real as (...x: unknown[]) => unknown).apply(this, a);
    } as typeof real;
    const synth = {
      speaking: false,
      pending: false,
      getVoices: () => [],
      addEventListener: () => undefined,
      cancel: () => undefined,
      pause: () => undefined,
      resume: () => undefined,
      speak(u: SpeechSynthesisUtterance) {
        if (!u.text.trim()) return;
        (w.__said as string[]).push(u.text);
        if (k === 'neverStarts') return;
        setTimeout(() => {
          if (k === 'speaks') u.onstart?.(new Event('start') as SpeechSynthesisEvent);
          setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 300);
        }, 20);
      },
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: k === 'missing' ? undefined : synth,
    });
  }, kind);
}

const shot = async (page: Page, name: string): Promise<void> => {
  const dir = process.env.LISTEN_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};
const said = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __said: string[] }).__said);
const pick = (page: Page, field: string, value: string) =>
  page.locator(`[data-field="${field}"][data-value="${value}"]`);

test('three orders by keyboard, without the café', async ({ page }) => {
  await stubVoice(page, 'speaks');
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?listen');
  const root = page.locator('[data-listen-screen]');
  const hear = page.locator('[data-act="hear"]');
  await expect(root).toHaveAttribute('data-round', '1');
  await shot(page, 'first-390');

  // Every control is big enough to tap.
  for (const b of await root.locator('button:visible').all())
    expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);

  // Long blacks have no milk, temperature or heart.
  await expect(pick(page, 'milk', 'full')).toHaveAttribute('aria-pressed', 'true');
  await pick(page, 'drink', 'longBlack').click();
  await expect(pick(page, 'milk', 'full')).toBeHidden();
  await pick(page, 'drink', 'flatWhite').click();
  await expect(pick(page, 'heart', 'no')).toBeVisible();

  for (let round = 1; round <= 3; round++) {
    await expect(root).toHaveAttribute('data-round', String(round));
    if (round > 1) await expect(hear).toBeFocused();
    else await hear.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Listened once')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Listened twice')).toBeVisible();
    const words = (await said(page)).at(-1) as string;
    expect(await page.locator('body').innerText()).not.toContain(words);

    await pick(page, 'drink', 'flatWhite').focus();
    await page.keyboard.press('Space');
    await page.locator('[data-act="ring"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[role="status"] [data-feedback] [data-said]')).toBeVisible();
    await expect(page.locator('[data-act="next"]')).toBeFocused();
    if (round === 3) await shot(page, 'feedback-390');
    await page.keyboard.press('Enter');
  }
  await expect(root).toHaveAttribute('data-listen-screen', 'result');
  await expect(root).toHaveAttribute('data-score', /^[0-3]$/);
  await shot(page, 'result-390');

  expect(await page.evaluate(() => (window as unknown as { __gl: number }).__gl)).toBe(0);
  expect(asked.filter((p) => /three|\/app\/boot|\/world\//.test(p))).toEqual([]);

  await root.getByRole('link').click();
  await expect(page.locator('#title')).toBeVisible();
});

test('the score is kept as soon as the third order is rung up', async ({ page }) => {
  await stubVoice(page, 'speaks');
  await page.goto('/?listen');
  const root = page.locator('[data-listen-screen]');
  const kept = () => page.evaluate(() => localStorage.getItem('nwc.listen.v1'));
  const ringUp = async (): Promise<void> => {
    await pick(page, 'drink', 'flatWhite').click();
    await page.locator('[data-act="ring"]').click();
    await expect(page.locator('[data-feedback]')).toBeVisible();
  };
  for (let round = 1; round <= 3; round++) {
    await expect(root).toHaveAttribute('data-round', String(round));
    expect(await kept()).toBeNull();
    await ringUp();
    if (round < 3) await page.locator('[data-act="next"]').click();
  }
  // Closed on the last answer, before "See how you went".
  const first = await kept();
  expect(first).not.toBeNull();
  await page.reload();
  await expect(root).toHaveAttribute('data-listen-screen', 'result');

  // Practice reaches the same point and keeps nothing.
  await page.locator('[data-act="practise"]').click();
  for (let round = 1; round <= 3; round++) {
    await page.locator('[data-act="hear"]').click();
    await expect(page.getByText('Listened once')).toBeVisible();
    await ringUp();
    if (round < 3) await page.locator('[data-act="next"]').click();
  }
  expect(await kept()).toBe(first);
});

for (const kind of ['missing', 'silent', 'neverStarts'] as const)
  test(`an order can be read and finished when the voice is ${kind}`, async ({ page }) => {
    await stubVoice(page, kind);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/?listen');
    for (let round = 1; round <= 3; round++) {
      if (kind !== 'missing') await page.locator('[data-act="hear"]').click();
      await expect(page.locator('[role="status"] [data-no-voice]')).toBeVisible();
      await expect(page.locator('.lqRead')).not.toBeEmpty();
      if (round === 1) await shot(page, `${kind}-320`);
      await pick(page, 'drink', 'longBlack').click();
      await page.locator('[data-act="ring"]').click();
      await expect(page.locator('[data-feedback]')).toBeVisible();
      // Nothing runs off the side of a small phone.
      const over = await page.locator('#listen').evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(over).toBe(0);
      await page.locator('[data-act="next"]').click();
    }
    await expect(page.locator('[data-listen-screen="result"] [data-read-only]')).toContainText(
      'Read, not heard: this device had no voice.',
    );
    const over = await page.locator('#listen').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(over).toBe(0);
    await shot(page, `${kind}-result-320`);
  });
