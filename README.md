# No Wukkas Café ☕🇦🇺

**Your first day as a barista in Sydney. The customers are friendly, the coffee is good, and you cannot understand a word.**

![The café at 6:40 am: a red espresso machine, jacarandas and terrace houses through the window, and the question "Can you understand this order?"](docs/title.jpg)

A 3D café game in the browser, about an accent. Take three orders a day by ear in about a minute, the same three for everybody. Or step behind the counter, where Gaz the owner gives you three goes at one flat white with a heart on it.

**Play:** [today's three orders](https://edwardh-jedi.github.io/no-wukkas-cafe/?listen) · [the game](https://edwardh-jedi.github.io/no-wukkas-cafe/) · or `npm install && npm run dev`

| | |
|---|---|
| ![Gaz, the owner, opens the morning rush](docs/gaz.jpg) | ![Milk blooming in a cup, with the outline of a heart to follow](docs/latte.jpg) |
| The morning rush: six customers, every order by ear | The pour: height, flow and aim decide whether it is a heart |

## How I used AI

Claude Code writes the game and Codex tries to break it. They work from the same rules in [AGENTS.md](AGENTS.md), and I decide what the game is, what feels right in the hand, and what ships.

- **The reviewer has to prove it.** Codex may not say "this looks risky". It writes a test that fails, and the test stays in the repo ([tests/review](tests/review)). Nine of its ten reviews in October did: 44 failing tests, each one then made to pass. The worst was a storage error at the wrong moment that replaced a week of progress with a new game.
- **The rules can be tested without a screen.** Orders, scoring, patience and money run in plain Node from one seed, and a lint rule stops the game logic from touching the browser. So a day can be replayed exactly, by me or by an agent.
- **Bots check the difficulty.** Three made-up players work through week one, 30 seeds each. The beginner passes Monday 90% of the time and never passes Thursday, which is written down as a problem to solve and not hidden ([DEVLOG](docs/DEVLOG.md)).
- **A green test is not a good pour.** Every score was right while pushing the mouse straight up moved the jug to the right. The camera and the lesson were rebuilt around the hand, without touching a single score ([report](LATTE_V2_REPORT.md)).

## Honest limits

- The voices are your browser's own text-to-speech, not recordings, so customers sound different on each device and an accent is only as good as the voices installed there.
- The public page is updated by hand. Until the build with the daily orders is up, the first link opens the game instead.
- Nobody outside has playtested it yet, and it has not been checked on a real phone.

## Status

| | |
|---|---|
| **Stage** | Playable in `src/` (Vite + TypeScript + Three.js). The public page still shows an older build |
| **Playable** | Today's three orders, Day 1 barista trial, Day 2 morning rush, the week (Monday to Friday shifts), Endless Rush, Full café (six drinks, shot bench, nothing to unlock), latte art practice (heart, tulip, rosetta, ripple heart, swan, and a throwdown) |
| **Voices** | Placeholder macOS clips (personal use only); licensed voices are not recorded yet, so `npm run release:check` fails by design |
| **Prototype** | [`prototype/game.html`](prototype/game.html): single file, Three.js r128 via CDN; design reference for the customer + economy loop |
| **Next** | Playtest with people who have never seen it; plan and status in [`todo.md`](todo.md) |

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the full plan.

## How to play

Play in the browser (links at the top), or run it locally (see Getting started) with `npm run dev`, which opens http://localhost:5183. On a phone on the same Wi-Fi, run `npm run dev -- --host`, then open `http://<your Mac's LAN IP>:5183/` in Safari or Chrome.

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

## Licence

TBD. Choose before making the repo public (MIT for code is a common default; audio and art assets may need separate terms).

## Playtesting

Running a 30-minute playtest is described in [docs/playtests/README.md](docs/playtests/README.md) (notes template: [docs/playtests/TEMPLATE.md](docs/playtests/TEMPLATE.md)). The game keeps a local playtest log (Settings → Playtest log → Export log; nothing is sent anywhere), and `npm run playtest:summary -- <files>` turns exported logs into tables.

## For developers

- Every command (dev, build, `build:clean`, deploy, tests, balance, voices) with what it does is in [AGENTS.md §3](AGENTS.md#3-commands).
- The architecture (pure sim + seeded RNG + headless balance) is written up in [docs/DEVLOG.md](docs/DEVLOG.md).
- The plan and its status live in [todo.md](todo.md) (milestones), with the evidence archive in [docs/TODO.md](docs/TODO.md).
