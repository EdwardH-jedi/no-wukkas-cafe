# Roadmap

Guiding bet: **most of the fun gain comes from Phase 1** (making drinks with your hands under rush-hour pressure). Content added before that only makes a longer quiz. Don't start Phase 2+ until Phase 1 playtests are clearly more fun than the prototype.

Status legend: `[ ]` todo · `[~]` in progress · `[x]` done (only when checks actually ran)

---

## Day 1: Barista trial shift (new first playable day)

Day 1 is now a job trial: the player applies at No Wukkas and makes one flat white while Gaz, the owner, watches. No customers, no economy yet. Built directly in `src/` on the Phase 0 scaffold.

- [x] **D1.1 Trial flow:** greeting → grind → tamp/lock → shot → steam → owner demo → up to 3 attempts (pour → inspect → feedback) → verdict → restart (`src/core/trial.ts`)
- [x] **D1.2 Latte-art sim:** 128² foam field on the cup surface driven by pitcher position, height and flow (source push, wake drag, forward jet, MacCormack advection); same physics for the owner's demo and the player (`src/sim/latte/`)
- [x] **D1.3 Deterministic judging:** heart-template IoU (±20°), cleft + tip, mirror symmetry, centring, crispness, spill/fill; validity rules; bands 0–24 / 25–59 / 60–84 / 85–100; best valid attempt wins
- [x] **D1.4 Gaz:** event-keyed dialogue with frustration tiers, cooldowns and no-repeat pools; canvas-face expressions, gestures, head tracking
- [x] **D1.5 View:** café scene, machine/grinder/jug/cup, coffee-surface shader, camera shots, synthesised SFX, TTS behind `voice.ts`, HUD + result card + verdict
- [x] **D1.6 Checks:** sim/core unit tests, Playwright e2e playing the whole trial with real mouse input
- [x] **D1.7 Trackpad + replay:** Space to tip and 1/2/3 height presets (no click-and-scroll needed), pinch can't zoom the page, restart from the pause menu; Gaz remembers streaks (same mistake twice, improving twice, failing twice)
- [ ] **D1.8 Playtest** on a real MacBook trackpad and iPhone Safari; tune pour feel and steam timing from what people actually do
- [x] **D1.9 Latte art v2** (`LATTE_V2_REPORT.md`): straight-on close-up pour camera, spout-solid ghost jug, crema/microfoam relief, stream that trails the jug, ripples where it lands; pour gate (no accidental pours), aim limit, height-shadow aim ring; lesson strip with the controls doing the pour; Gaz's demo in four narrated chapters at a teaching pace (bit-identical heart); latte-art practice mode (heart guide, reset, review that says why)

## Day 2: The morning rush (first paid shift)

Six customers (Mei joined on 2026-10-13), one espresso station, Gaz watching. Reuses the Day 1 mechanics unchanged; orders are now heard and rung up (see "Voice + listening").

- [x] **D2.1 Orders + matching:** take orders (also mid-drink), tickets with patience, make a flat white or a long black, serve it to the customer you pick; wrong drinks are handed back and stay on the pass
- [x] **D2.2 Drinks:** long black = hot water then the shot (crema kept); modifiers only where the mechanics can show them: extra hot (68–74 °C steam) and a requested heart (scored art); drinks cool on the pass
- [x] **D2.3 Customers:** Dazza, Priya, Nan Beryl, Jiwoo, Karen from the prototype cast, scripted movement, faces that follow patience, own lines for ordering/impatience/serving/complaints/walking out
- [x] **D2.4 Gaz + speech:** reacts to slow service, wrong drinks, misses, walk-outs and good runs; one subtitle channel with priorities so nobody talks over anyone
- [x] **D2.5 Shift report:** orders completed, correct orders, average serve time, satisfaction, tips (cents), waste, grade + Gaz's verdict; replay and back to title
- [x] **D2.6 Checks:** sim/core unit tests incl. bot difficulty profiles, Playwright e2e of a whole shift, evidence in `docs/verification/2026-10-12-day2/`
- [ ] **D2.7 Playtest** a full shift with real players; tune patience, arrival times and tips from what they do
- [x] **D2.8 Serve result card** (2026-11-04): after each serve, hand-back or walk-out a card says how it went (% happy, tip, what they noticed; why a drink came back and whether the ticket was misheard) and what to do next (register, next ticket, who is coming in, "That's everyone"); `src/ui/serveResult.ts`, `tests/ui/serveResult.test.ts`, `tests/e2e/rush.spec.ts`

## Phase 0: Port and measure

Goal: the prototype running from a clean, tested TypeScript codebase, with telemetry to tell what's fun.

- [x] **0.1 Scaffold:** Vite + TS strict, ESLint/Prettier, Vitest, Playwright, all scripts from AGENTS.md §3 (stubs are fine for `balance`/`test:e2e`), `.gitignore`, CI-free for now
- [ ] **0.2 Core:** seeded RNG (`core/rng.ts`), game clock with pause, state machine, event bus, versioned save (`version: 1`)
- [ ] **0.3 Data:** move `DRINKS, MILKS, TEX, SLANG, CAST, STYLE, CHAT, ACCENT, NEWS, UPGRADES, CARS, HOMES, TREATS` into `src/data/` with types
- [ ] **0.4 Sim:** port `recipe`, `describe`, `phraseDrink`, `accentify`, `randomRecipe`, `evaluate`, `priceOf`, customer patience, specials schedule and `endDay` economy into `src/sim/`. Money in cents. Unit tests for each
- [ ] **0.5 World:** café scene, humans (with `dispose()`), cup visual, head-look camera, raycast picking, traffic/pedestrians/ibis on latest three.js
- [ ] **0.6 UI + audio:** HUD, docket, station bar, bubbles, choice cards, summary receipt, shop, cheat sheet, SFX, TTS behind `voice.ts`
- [ ] **0.7 Parity check:** side-by-side with `prototype/game.html`; e2e test plays day 1 (boot → serve → summary)
- [ ] **0.8 Telemetry (local only):** log per day: served, accuracy per field, pardons used, walk-outs, time-to-serve, quit point. "Export log" button in the cheat sheet
- [ ] **0.9 Balance script:** `npm run balance` simulates 30 days × {novice, average, expert} and writes `reports/balance.csv` (cash, rating, stress, day of first car/branch/home)
- [ ] **0.10 Playtest #1:** 3–5 people (working-holiday makers and international students are ideal). Write findings in `docs/playtests/2026-xx-xx.md`

**Exit criteria:** parity with the prototype, sim test coverage on orders/evaluation/economy, a first telemetry baseline.

## Phase 1: Hands (core-loop depth)

Goal: making a drink takes skill and timing, and rush hour becomes juggling.

- [ ] **1.1 Shot extraction:** hold to extract; target 25–30 s real-world time compressed to about 2 s; under/over-extraction lowers the taste score
- [ ] **1.2 Steam wand:** hold to heat with a live thermometer. Aeration time sets the foam (replaces the texture buttons). 55–65 °C is the sweet spot; "extra hot" means 70 °C. Karen's complaint becomes a real, winnable order
- [ ] **1.3 Two group heads + docket rail:** take several orders at the register first, then build in parallel. Drinks left sitting go cold
- [ ] **1.4 Scoring split:** accuracy / taste / speed, a combo streak for consecutive perfects, tip multiplier
- [ ] **1.5 Juice:** machine sounds tied to actions, cup slide-to-customer animation, subtle camera kick, perfect-drink sting
- [ ] **1.6 Playtest #2:** compare against the Phase 0 baseline (session length, return rate for day 3+, self-reported fun)

**Exit criteria:** playtesters want to "just do one more day" more than in Phase 0.

## Voice + listening (overnight, 2026-10-13)

See `OVERNIGHT_REPORT.md` for evidence and what is still placeholder.

- [x] **V.1 Audio:** one AudioContext unlocked in the Start click; voice/ambience/SFX buses and volumes; recorded clips with decode checks; replay; pause freezes audio; visible status and fallback to browser speech
- [x] **V.2 Voice pipeline:** every spoken line enumerated; `npm run voices` renders MP3s and a manifest (ids, character, accent, locale, transcript, duration); subtitle timing follows clip length
- [ ] **V.3 Real voices:** replace the placeholder macOS voices (Gaz is a pitched-down female voice; all Australians share one voice) with licensed actors or a licensed TTS service; a native-speaker listen-through for each accent
  - Progress (2026-10-14, `VOICE_V2_REPORT.md`): casting page `/dev/casting.html` (auditions side by side, ratings, decisions → JSON, release rules as checks), provider and actor research (`docs/VOICE_PROVIDERS.md`). **No real audition audio yet**: waiting on Edward's provider/actor and budget decision.
- [x] **V.4 Listening on Day 2:** 30 curated orders with answer keys (4 accent groups × tiers 1–3), register, replay / "repeat that?" / clarifying questions with costs, misheard tickets have consequences, Easy/Normal/Hard, subtitle rules, learning mode, listening stats in the report
- [x] **V.5 NPCs:** eye contact, audio-driven mouths, blinks, reactions; ghosted jug while pouring
- [ ] **V.6 Playtest** listening difficulty and aid costs with real players; iPhone Safari audio check
- [x] **V.7 Music QA tools:** `/dev/listening.html` on the real engine (moods, bus volumes, ducking under real dialogue, pause), offline loudness / true-peak / clipping / DC measurement; DC offset in the FM keys fixed with a regression test
- [ ] **V.8 Human listening review** of the three moods on speakers, headphones and a phone (lab notes → `reports/listening-notes.json`)
- [x] **V.9 Japanese accent** (2026-11-04): Kenji, the prototype's exchange student, with 7 curated orders (tiers 1–3), answers, reactions and a phrasebook; ja-JP placeholder voice (Kyoko, darkened). **Endless Rush only** for now: Day 2 and the week keep their six (adding him to the week changes Tuesday on and the review's week snapshots; Edward's call). The browser-voice fallback is a tested pure picker (`pickVoice`: cast list → locale → language → en-AU → en-GB → English, gender within a pool); per-accent loop tests in `tests/core/rushAccents.test.ts`

## Phase 2: Listen (real comprehension)

- [ ] **2.1 Progressive text removal:** full subtitles on days 1–3, then fragments ("…lahj… flah… sugs"), then audio only on Hard. Café noise rises with the queue
- [x] **2.2 Clarifying questions:** instead of a full repeat, ask one targeted question ("Oat or almond?", "How many sugars?"). Cheaper than "Sorry?" *(Day 2: Drink? Milk? Hot? Heart?)*
- [ ] **2.3 Pre-rendered voice clips:** real Australian-accent voices, assembled from segments (greeting / size / strength / milk / drink / sugar / closer); roughly 300 clips, lazy-loaded; TTS as fallback
- [ ] **2.4 Slang expansion:** about 60 → 200 entries; regional voices (Western Sydney, Kiwi, Scottish backpacker); mishearing pairs (soy / sorry, flat / black)
- [x] **2.5 Difficulty modes:** Tourist / Local / True Blue *(as Easy / Normal / Hard for Day 2)*

## Phase 3: People and consequences

- [ ] **3.1 Regular affinity:** each regular remembers service quality; affinity unlocks their small story arc (e.g. Jiwoo's last day before flying home, Nan Beryl's 1987 story) *(M8-1: built as text on the shift report; tick after the M8 E2E)*
- [ ] **3.2 Review feed:** Google reviews as readable text, pinned by date; they affect the next day's foot traffic
- [ ] **3.3 Karen as a recurring boss:** escalates across the week and remembers how you handled her last time
- [ ] **3.4 Rival café:** "Third Wave Collective" opens across Crown St; weekly rating battle
- [ ] **3.5 Staff:** hire and train juniors who make visible mistakes you can catch before serving

## Phase 4: Economy and meta

- [ ] **4.1 Branches as levels:** each branch has its own customer mix and accent profile (Bondi surfers and tourists, Parramatta, Gangnam in Korean). Branch income decays unless you work a shift there. Fixes the late game where skill stops mattering
- [ ] **4.2 Weekly goals and awards:** e.g. "20 perfect flat whites in a day → Surry Hills Best Coffee"
- [ ] **4.3 Seasonal events:** Christmas in a heatwave, Vivid Sydney night trade, State of Origin day, Australia Day
- [ ] **4.4 Rebalance** with `npm run balance`. Targets: first car ≈ day 2, first branch ≈ day 7, Mosman ≈ days 25–35 (average player)
- [ ] **4.5 More endings** than Mosman (e.g. franchise empire, sell up and move to Byron)

## Phase 5: Ship

- [ ] **5.1 Performance pass** against the AGENTS.md §7 budget on a real mid-range Android and iPhone
- [ ] **5.2 Accessibility:** subtitle toggles, text size, colour-blind-safe milk labels, reduced motion, remappable keys
- [ ] **5.3 Deploy:** static host with a custom domain, OG image, analytics (privacy-friendly)
- [ ] **5.4 Write-up:** a devlog/README section covering the architecture (pure sim + seeded RNG + headless balance testing) and playtest learnings
- [ ] **5.5 Stretch:** evaluate Steam via a desktop wrapper (Tauri/Electron). This needs Windows build testing

---

## Success metrics (tracked from Phase 0 telemetry)

| Metric | Why |
|---|---|
| Median session length | Is the loop sticky? |
| % of players reaching day 3 / day 7 | Early drop-off shows onboarding or difficulty problems |
| Pardons per order by day | Listening difficulty curve: should dip, then rise as accents thicken |
| Accuracy per field (size, shots, milk…) | Shows which parts of an order confuse people |
| Walk-outs per rush hour | Pressure is working vs. just punishing |
