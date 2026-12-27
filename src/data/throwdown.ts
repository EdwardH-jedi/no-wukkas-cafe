// The Thursday night throwdown: baristas pour the same design side by side and three judges point
// at the better cup. Invented people from invented cafés.

import type { DesignId } from '../sim/latte/designs';

export interface Rival {
  name: string;
  from: string;
  design: DesignId;
  /** Typical points out of 100 and how far they stray from it. */
  points: number;
  spread: number;
  /** Seconds each barista gets for this cup. */
  clock: number;
  intro: string;
  win: string;
  lose: string;
}

export const RIVALS: readonly Rival[] = [
  {
    name: 'Milo',
    from: 'first week on the job',
    design: 'heart',
    points: 50,
    spread: 6,
    clock: 40,
    intro: 'I watched two videos on the bus. How hard can it be?',
    win: 'Fair enough. Teach me that?',
    lose: 'Wait, I won? I actually won?',
  },
  {
    name: 'Tess',
    from: 'the hole in the wall on Bourke St',
    design: 'tulip',
    points: 60,
    spread: 6,
    clock: 40,
    intro: 'Three layers, clean lines. Try and keep up.',
    win: 'Clean stack. Annoyingly clean.',
    lose: 'Needs more gap between the pushes, mate.',
  },
  {
    name: 'Arlo',
    from: 'the roastery in Marrickville',
    design: 'rosetta',
    points: 68,
    spread: 5,
    clock: 40,
    intro: 'Rosetta. It’s all in the wrist.',
    win: 'Look at those leaves. Righto, you’ve got me.',
    lose: 'Lovely try. Mine’s got more leaves.',
  },
  {
    name: 'June',
    from: 'last year’s runner-up',
    design: 'ripple',
    points: 75,
    spread: 5,
    clock: 40,
    intro: 'Nobody finishes a ripple heart on their first night.',
    win: 'Well. Runner-up again, then.',
    lose: 'Told you. Come back next Thursday.',
  },
  {
    name: 'Dom',
    from: 'three-time champion',
    design: 'swan',
    points: 82,
    spread: 4,
    clock: 45,
    intro: 'A swan. I’ll even let you pour first.',
    win: 'Three years. Three years I’ve had that trophy.',
    lose: 'Good hands. Not good enough hands.',
  },
];

export interface Judge {
  name: string;
  /** What they look at: the picture, the pouring, the tidiness of the cup. */
  taste: { art: number; flow: number; cup: number };
  likes: string;
}

export const JUDGES: readonly Judge[] = [
  { name: 'Gaz', taste: { art: 1, flow: 0.4, cup: 0.6 }, likes: 'the picture' },
  { name: 'Mei', taste: { art: 0.9, flow: 1, cup: 0.3 }, likes: 'good hands' },
  { name: 'Frankie', taste: { art: 0.9, flow: 0.3, cup: 1.1 }, likes: 'a clean, full cup' },
];
