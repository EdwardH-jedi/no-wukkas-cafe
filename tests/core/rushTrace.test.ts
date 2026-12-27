// Determinism guard for Day 2: the full event log, shift summary and listening records of seven
// seeded headless shifts, hashed. Recorded on origin/main's Day 2 (first-shift pacing) after the
// rush.ts split, and re-recorded on 2026-12-27 for the finer milk grid (in the normal shift only
// the cups' quality moved, by 0.003; the idle shift, which pours nothing, kept its hash). Any
// behaviour change in the rush machine changes a hash. If a change is intended, re-record.

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { playRush, type ListenBot } from '../helpers/rushBot';

const PROFILES: Record<string, ListenBot> = {
  normal: { seed: 3 },
  hard: { seed: 11, difficulty: 'hard' },
  easy: { seed: 5, difficulty: 'easy' },
  aids: {
    seed: 9,
    aids: () => [{ type: 'replay' }, { type: 'repeat' }, { type: 'clarify', field: 'milk' }],
  },
  misheard: {
    seed: 4,
    heard: (c) =>
      c.order.type === 'flatWhite'
        ? { type: 'longBlack', milk: null, extraHot: false, heart: false }
        : { type: 'flatWhite', milk: 'oat', extraHot: false, heart: false },
  },
  hurry: { seed: 6, hurry: true },
  idle: { seed: 8, idle: true },
};

function trace(o: ListenBot): string {
  const { r, events } = playRush(o);
  const body = JSON.stringify({
    // The shot bench's own events (the window calls whether or not anyone answers) aside: nobody
    // here touches it, so everything else must be exactly the shift it always was.
    events: events.filter((e) => e.type !== 'bench'),
    summary: r.summary,
    listening: r.listening,
  });
  return createHash('sha1').update(body).digest('hex');
}

describe('rush trace', () => {
  it('seeded shifts replay byte-for-byte', () => {
    const hashes = Object.fromEntries(Object.entries(PROFILES).map(([k, o]) => [k, trace(o)]));
    expect(hashes).toMatchInlineSnapshot(`
      {
        "aids": "af1f21e1c65db0b3d642e120e8af76797a815f96",
        "easy": "231e70b56532b7ebc44680097f2c4f6281cc58ce",
        "hard": "92f388b235a5c0c729fb2265cbd1e0fbc0a87a50",
        "hurry": "e20e2e88d69aee9caaecee2da20f3ced721b3735",
        "idle": "90a50992c8d385091bb9c22a3e4455d5d9b93c2f",
        "misheard": "f62bad7cdedff94e1a77474309a27aaad0e89094",
        "normal": "21b2b99fe92ac1c452baa25bed6b02b65fa17e33",
      }
    `);
  });
});
