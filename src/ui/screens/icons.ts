// Line icons for the café upgrades, by upgrade id (data/upgrades.ts). Decoration only: the name and
// the effect next to each say what it is, so an upgrade without an icon still reads.

const svg = (body: string): string =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const UPGRADE_ICON: Readonly<Record<string, string>> = {
  grinder: svg(
    '<path d="M14 6h20l-4 13H18z"/><path d="M16 19h16v17H16z"/><path d="M11 42h26M20 36v6M28 36v6M16 27h-4v5"/><circle cx="24" cy="27" r="3"/>',
  ),
  secondGroup: svg(
    '<path d="M6 8h36v8H6z"/><path d="M11 16v6h9v-6M28 16v6h9v-6M13 22v4h5v-4M30 22v4h5v-4"/><path d="M15.5 29v3M32.500 29v3M10 35h11l-1.500 7h-8zM27 35h11l-1.500 7h-8z"/>',
  ),
  steamWand: svg(
    '<path d="M12 6h8v7h-8zM16 13v6l9 12"/><path d="M19 26h19l-3 16H22z"/><path d="M38 30c5 0 5 8-1.500 8M28 8c-3 3 3 5 0 9M36 8c-3 3 3 5 0 9"/>',
  ),
  docketRail: svg(
    '<path d="M4 8h40v5H4z"/><path d="M9 13h12v20l-3-2-3 2-3-2-3 2zM27 13h12v26l-3-2-3 2-3-2-3 2z"/><path d="M12 19h6M12 24h4M30 19h6M30 24h6M30 29h4"/>',
  ),
};
