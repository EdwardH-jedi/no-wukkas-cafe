// Who sticks their head in at the takeaway window for a round of espressos (core/rush/bench.ts).
// Text only: nobody here speaks, so there is nothing to voice.

export interface WindowParty {
  id: string;
  /** "Three shots for …" on the card. */
  name: string;
  /** How many espressos they can ask for. */
  shots: readonly [number, number];
}

export const WINDOW_PARTIES: readonly WindowParty[] = [
  { id: 'tradies', name: 'Tradies from the site', shots: [3, 4] },
  { id: 'nurses', name: 'Nurses off night shift', shots: [2, 3] },
  { id: 'couriers', name: 'Bike couriers', shots: [2, 2] },
  { id: 'film', name: 'A film crew', shots: [4, 4] },
  { id: 'runners', name: 'The run club', shots: [3, 3] },
  { id: 'council', name: 'Council road crew', shots: [2, 4] },
];
