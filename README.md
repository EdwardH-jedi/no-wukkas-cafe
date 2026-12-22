# No Wukkas Café ☕🇦🇺

> Decode the accent. Survive the Karens. Pull the perfect flattie. Buy the Mosman harbour-front.

**Can you understand this order?** You're the new barista in Surry Hills, Sydney, taking coffee orders by ear from a very Australian queue. Try three orders a day in about a minute, the same three for everybody, or step behind the counter of the first-person 3D café and make the drinks too.

## Play

- **Today's three orders:** https://edwardh-jedi.github.io/no-wukkas-cafe/?listen
- **The game:** https://edwardh-jedi.github.io/no-wukkas-cafe/

The voices are the browser's own for now. You hear your browser's own voice (text-to-speech), not a recording, so the customers sound different on each device, and an accent is only as good as the browser voices installed there. The public page is updated by hand: until the build with the daily challenge is published, the first link opens the game instead.

## The idea

> *"Oi moite! Lahj strawng flattie, sugar? Nah yeah, three. Gotta be on site in ten."*

Work out what they actually said, make it right, and do it before their patience runs out. By 2 pm the day's receipt prints: rent, wages, beans and milk, the ATO. Whatever's left buys upgrades, a ute, a terrace, and one day a harbour-front in Mosman.

![Prototype screenshot](docs/prototype-screenshot.png)

## Status

| | |
|---|---|
| **Stage** | Day 1 barista trial playable in `src/` (Vite + TypeScript + Three.js) |
| **Day 1** | Job trial at No Wukkas: grind, pull a shot, steam milk, pour a latte-art heart while Gaz the owner judges you. Three goes |
| **Prototype** | [`prototype/game.html`](prototype/game.html): single file, Three.js r128 via CDN; reference for the customer + economy loop |
| **Next** | Playtest the trial, then port the customer day from the prototype (Roadmap Phase 0) |

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the full plan.

## How to play

Play in the browser (links under [Play](#play)), or run it locally (see Getting started) with `npm run dev`, which opens http://localhost:5183. On a phone on the same Wi-Fi, run `npm run dev -- --host`, then open `http://<your Mac's LAN IP>:5183/` in Safari or Chrome.

What's playable now:

- Can you understand this order? Three orders a day by ear, about a minute, with a result to send to a friend.
- Day 1 barista trial: one flat white with a heart for Gaz, three goes.
- Day 2 morning rush: six customers, take every order by ear.
- The week: Monday to Friday shifts with tips and café upgrades.
- Endless Rush: unlocks after passing Monday.
- Latte art practice: no customers, no clock.

| Keys | What they do |
|---|---|
| Mouse | move the jug · set steam depth |
| Hold click / Space | grind · steam · pour (trackpad: use Space) |
| 1 · 2 · 3 | jug high · lift · low (trackpad-friendly) |
| Scroll · W / S | fine jug height while pouring |
| Enter | confirm · next |
| T | take the order at the register |
| Esc | pause |

Keys can be remapped in Settings; Settings also has subtitles, text size, learning mode and pour feel.

On a phone, touch to steer the jug and steam; the on-screen buttons stand in for keys. Tap Start (or any button) first so sound can play, because iOS needs a tap before audio.

## What's in the game (prototype)

- **First-person counter view** with mouse head-look (drag on touch) and clickable stations: grinder, group heads, steam wand, milk cartons, cup stacks, sugar/choc/chai/syrups, ice, bin, bell.
- **16 drinks** from flat white to magic, piccolo, long mac and dirty chai, unlocking over the first four days.
- **Accent decoding:** orders are generated in Aussie English with slang and phonetic accents that get thicker every day. "Sorry, say again?" gives a plain version at a patience cost. A slang dictionary fills in as you hear new words.
- **A recurring cast:** Dazza the tradie, Nan Beryl, Jiwoo on a working holiday (아아!), Wei with a group order before his COMP exam, Aunty Linh, Priya after night shift, and the difficult ones: Karen, an influencer, a real-estate agent, a laptop camper. Regulars start ordering "the usual".
- **Events:** complaint showdowns, an EFTPOS outage, a council health inspection, and bin chickens (ibises) raiding the banana bread.
- **Economy and life sim:** a daily P&L receipt, rent hikes, weekly BAS, stress and burnout, café upgrades, branches from Bondi to Gangnam, cars, and property with a 20% deposit, stamp duty and mortgage repayments.

## Getting started (macOS)

### Prerequisites

```bash
xcode-select --install                     # git + build tools
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
brew install fnm                           # Node version manager
fnm install 24 && fnm default 24           # Node 24 LTS
node -v                                    # v24.x
```

AI tooling (optional but assumed by the docs): **Claude Code** for implementation, **Codex** for review. See [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md).

### Run the prototype right now

```bash
npx serve prototype
# open http://localhost:3000/game.html (needs internet for the Three.js CDN)
```

### Run the real project

```bash
npm install
npm run voices         # macOS only: render the placeholder voice clips into voice-cache/ (~2 min)
npm run dev            # http://localhost:5183 (opens automatically)
npm test               # unit tests
npm run balance        # 30-day economy simulation → reports/balance.csv
```

Full command list: [AGENTS.md §3](AGENTS.md#3-commands).

### Test on your iPhone

1. `npm run dev -- --host` and open the printed network URL (port 5183) on the iPhone (same Wi-Fi).
2. On the iPhone: **Settings → Apps → Safari → Advanced → Web Inspector** on.
3. On the Mac: **Safari → Settings → Advanced → "Show features for web developers"**, then **Develop → [your iPhone] → the page** to get the console and debugger.

## Project structure (target)

```
no-wukkas-cafe/
├─ AGENTS.md            shared rules for AI agents (Codex reads this)
├─ CLAUDE.md            implementer notes for Claude Code (imports AGENTS.md)
├─ README.md
├─ docs/
│  └─ ROADMAP.md        phases, tasks, success metrics
├─ prototype/
│  └─ game.html         original single-file demo (design reference, read-only)
├─ src/
│  ├─ core/             state machine, clock, seeded RNG, save/load
│  ├─ sim/              pure game logic (unit-tested, runs in Node)
│  ├─ data/             drinks, slang, cast, events, shop: content as data
│  ├─ world/            Three.js scene, café, humans, cup, picking
│  ├─ audio/            SFX + voice
│  └─ ui/               HUD, docket, modals, shop
├─ scripts/balance.ts
├─ tests/
└─ public/assets/
```

## Tech stack

Vite · TypeScript (strict) · Three.js · Vitest · Playwright. Static build, deployable to any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages).

## Kickoff: your first Claude Code session

From the repo root:

```bash
git init && git add -A && git commit -m "chore: project docs + prototype"
claude
```

Then paste:

> Read AGENTS.md, CLAUDE.md and docs/ROADMAP.md. Start Phase 0, task 0.1: scaffold the Vite + TypeScript project with the exact npm scripts from AGENTS.md §3, strict tsconfig, ESLint + Prettier, Vitest and Playwright. Don't port any game code yet. Show me the plan in Korean first.

## Licence

TBD. Choose before making the repo public (MIT for code is a common default; audio and art assets may need separate terms).

## Playtesting

Running a 30-minute playtest is described in [docs/playtests/README.md](docs/playtests/README.md) (notes template: [docs/playtests/TEMPLATE.md](docs/playtests/TEMPLATE.md)). The game keeps a local playtest log (Settings → Playtest log → Export log; nothing is sent anywhere), and `npm run playtest:summary -- <files>` turns exported logs into tables.

## For developers

- Every command (dev, build, `build:clean`, deploy, tests, balance, voices) with what it does is in [AGENTS.md §3](AGENTS.md#3-commands).
- The architecture (pure sim + seeded RNG + headless balance) is written up in [docs/DEVLOG.md](docs/DEVLOG.md).
- The plan and its status live in [todo.md](todo.md) (milestones), with the evidence archive in [docs/TODO.md](docs/TODO.md).
