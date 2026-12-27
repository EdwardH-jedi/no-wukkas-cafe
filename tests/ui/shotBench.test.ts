import { describe, expect, it } from 'vitest';
import { createEspresso } from '../../src/sim/espresso';
import type { BenchGroup } from '../../src/sim/bench';
import { benchMessage, groupText } from '../../src/ui/shotBench';

const group = (state: BenchGroup['state'], shotTime = 0): BenchGroup => ({
  state,
  time: 0,
  speed: 1,
  espresso: { ...createEspresso(), shotTime },
  grade: state === 'rest' ? 'perfect' : null,
});

describe('the shot bench panel', () => {
  it('says what each group is doing, and when to stop', () => {
    expect(groupText(group('empty'))).toBe('Pull');
    expect(groupText(group('prep'))).toBe('Tamping');
    expect(groupText(group('pulling', 10))).toBe('Running');
    expect(groupText(group('pulling', 28))).toBe('Stop!');
    expect(groupText(group('pulling', 34))).toBe('Too long');
    expect(groupText(group('rest'))).toBe('Perfect');
  });

  it('tells the player why a shot was lost and what the window paid', () => {
    const pull = (grade: 'perfect' | 'sour', run: number) =>
      benchMessage({ type: 'pull', group: 0, grade, run });
    expect(pull('perfect', 1)).toBe('Perfect shot');
    expect(pull('perfect', 3)).toBe('Perfect, 3 in a row');
    expect(pull('sour', 0)).toContain('tipped out');
    expect(benchMessage({ type: 'windowPaid', cents: 370 })).toContain('$3.70');
    expect(benchMessage({ type: 'start', group: 0 })).toBeNull();
  });
});
