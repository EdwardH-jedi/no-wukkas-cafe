# AGENTS.md

Shared context for every AI coding agent on this repo (Codex reads this file; Claude Code imports it from `CLAUDE.md`).
Keep it true. If you change a command, folder or rule, update this file in the same PR.

---

## 1. Project snapshot

**No Wukkas Café** — a first-person 3D café sim set in Surry Hills, Sydney. The player stands behind the counter, decodes Australian-accented orders, makes the drinks, survives difficult customers, and turns the profit into cars, property and new branches.

- **Platform:** web first (desktop + mobile browsers, iOS Safari included). Static build, no backend.
- **Stack (target):** Vite · TypeScript (strict) · Three.js (npm, latest) · Vitest · Playwright.
- **Current state:** `src/` holds the Vite + TypeScript game. The way in is the **daily listening challenge** ("Can you understand this order?", `?listen`, the title's first button): three spoken orders a day, the same for everybody, about a minute, then a result to share; it opens without the café and uses the browser's own voice. Playable days: the **Day 1 barista trial** (grind, shot, steam, pour a heart for Gaz the owner) and **Day 2, the morning rush** (six customers whose spoken orders you ring up by ear, tickets, serving, shift report). **The week** (title → "The week: shifts") runs the same rush as five shifts from `data/week.ts` with generated orders, shift events and an autosaved save (version 3 since Phase 7: v2 plus the player's keys; stored under `nwc.save.v2`, read through `migrate`; only the current shift is playable), plus Endless Rush, and a no-pressure **latte-art practice** mode from the title screen (pour, review with reasons, reset, Gaz's demo; see `LATTE_V2_REPORT.md`). In every shift the **shot bench** (`sim/bench.ts`, `core/rush/bench.ts`, `ui/shotBench.ts`, `world/shotBench.ts`) runs the machine's other two group heads beside the drink being made: Q and E start and stop a pull, kept shots wait on a rack and go stale, and they go into drinks (no grind, no pull), to the takeaway window's rounds (G) or to an impatient customer (their ticket's number). Dialogue is pre-rendered voice clips played through Web Audio (placeholder macOS voices for now; see `OVERNIGHT_REPORT.md`); see `docs/ROADMAP.md` → "Day 1" / "Day 2". The single-file prototype in `prototype/game.html` (Three.js r128 from a CDN, about 1,800 lines of plain JS) is still the **design reference** for the customer/economy loop that Phase 0 will port.
- **Owner:** Edward. Solo project with AI pair-programming.

## 2. Roles and working agreement

| Agent | Role | Writes code? |
|---|---|---|
| Claude Code | **Implementer**: builds features, writes tests, runs checks | Yes |
| Codex | **Reviewer/verifier**: reviews diffs, reproduces bugs, runs the checks, flags risks | Only small, clearly-scoped fixes when asked |

- **Talk to Edward in Korean.** Code, identifiers, comments, commit messages, PR text and in-game copy are in **English** (in-game English uses Australian spelling: *colour, favourite, flavour*).
- Work in small vertical slices: one feature or fix per branch/PR. Branch names: `feat/…`, `fix/…`, `chore/…`, `balance/…`.
- Commits follow Conventional Commits (`feat(sim): add steam temperature scoring`).
- Never push to `main` directly. Never force-push shared branches.
- If a task is ambiguous and the wrong guess is expensive (save-format changes, economy retune, large refactors), stop and ask Edward before building.

## 3. Commands

> All scripts exist. The dev server uses port **5183**, not Vite's default 5173: older sibling projects in `~/Desktop/Developer/cafe*` hold 5173, and a page that only says "No Wukkas Café" means you're looking at one of those. `test:e2e` needs Playwright's Chromium (`npx playwright install chromium`) and starts its own dev server on port 5179.

```bash
npm install            # install deps (Node 24 LTS)
npm run dev            # Vite dev server → http://localhost:5183 (opens the browser; port is strict)
npm run dev -- --host  # same, reachable from an iPhone on the same Wi-Fi
npm run build          # production build → dist/
npm run build:clean    # production build of HEAD from a `git archive` export (untracked files can't reach the audio gate) → dist/; prints bytes without audio, fails over -- --budget N (default 3,000,000)
npm run preview        # serve dist/ locally → http://localhost:4183
npm run deploy         # GitHub Pages: build:clean with base /<repo>/, dist/ + .nojekyll into a temp worktree of origin/gh-pages, commit "deploy <sha>", print the URL; DRY RUN unless -- --push (Edward's call); -- --domain <host> → base / + CNAME
npm run typecheck      # tsc --noEmit
npm run lint           # eslint + prettier --check
npm test               # vitest (sim + data unit tests)
npm run test:e2e       # playwright: Day 1 trial, Day 2 shift, the week (+ weekUi: browser bot passes Monday), audio specs, dev review pages, phone HUD layout, draw-call budget, the ?listen challenge, Kenji in Endless Rush (~45 min; 60+ run + 17 skipped: the opt-in evidence specs below); E2E_PORT=… to run beside another checkout; WEEK_UI_SHOTS=<dir> to write the week UI screenshots there, LISTEN_SHOTS=<dir> the challenge's
npm run test:e2e -- --config tests/review/playwright.ipv6.config.ts   # the same suite on [::1] (an unrelated server holds 127.0.0.1:5196 here); tests/review/playwright.probes.config.ts runs the review's three caption probes
POLISH_SHOTS=<dir> POLISH_COMMIT=<sha> npm run test:e2e -- polishEvidence   # opt-in: Phase 1.5 evidence, exact 390×844 + 1024×640 PNGs with JSON sidecars (A11Y_SHOTS=… a11yEvidence: Phase 7 accessibility)
npm run balance        # headless week 1 × {novice, average, expert} bots × 30 seeds → reports/balance.csv + first-try pass table (~3 min; -- --seeds N, -- --out path)
npm run pace           # headless Day 2 pacing: seeds 1–10 × {ideal, first-timer} bot × {easy, normal} (-- --detail per seed)
npm run playtest:summary -- <log.json …>  # exported playtest logs (Settings → Playtest log → Export log) → Markdown tables (sessions, shifts, walk-outs by stage, accuracy per field, pardons per order, register wait, quit points, trial verdicts); refuses other log versions; docs/playtests/README.md
npm run voices         # macOS only: render placeholder voice clips → voice-cache/ + src/data/voice/manifest.json
npm run voices -- --segments # macOS only: generated-order segment clips → voice-cache/segments/ (dev only; manifest untouched)
npm run voices:check   # voice manifest + files: missing audio, duration drift, duplicates, metadata (-- --release for ship checks); also the segment manifest
npm run voices:estimate # licensed voice pass: characters + AUD per TTS speaker of the release cast (CAST), the actors' share; refuses over the AU$20 cap (-- --segments, -- --cap N)
npm run voices:render  # licensed pass: dry run by default; -- --allow-paid renders the TTS cast (Google; GOOGLE_TTS_ACCESS_TOKEN + GOOGLE_CLOUD_PROJECT) → voice-cache/licensed/; -- --promote (offline) → public/assets/voice/ + manifest (segments → src/data/voice/segments.manifest.json); -- --import <dir> actors' takes (segment takes too); -- --segments, --only
npm run voices:sheet   # listen-through + recording sheet → voice-auditions/review-sheet.{json,md}: review fields per TTS speaker, file names per line for the actors
npm run voices:audition # casting auditions → voice-auditions/ + index.json (dry run by default; see docs/VOICE_CASTING.md)
npm run release:check  # ship gate: every voice clip licensed + build with the audio release gate (fails today: placeholders); ends with what clears the gate per speaker
npm run release:tag    # tags v<package.json version> on main, locally: refuses unless the tree is clean (untracked files too), main = origin/main and release:check passes; prints the push command, never pushes
```

Voice clips are **placeholders** (Apple system voices, personal-use only): they live in the gitignored `voice-cache/`, are served by the dev server only and are stripped from production builds. Run `npm run voices` after cloning and after editing any spoken line; a line written but not yet rendered goes in `AWAITING_RENDER` (`src/data/voice/script.ts`), the only lines the coverage tests let go without a clip (empty it after rendering). `npm test` checks the manifest only (it passes on a clean clone with no audio files); `npm run voices:check` checks the files themselves and fails on missing audio. Without clips the game falls back to browser speech and says so. Rules for release audio: `docs/VOICE_ASSETS.md`.

**Audio review pages (dev server only, never built):** `/dev/casting.html` (voice casting: auditions side by side, ratings, decisions → JSON; docs/VOICE_CASTING.md) and `/dev/listening.html` (café sound lab: the three music moods on the real engine, bus volumes, ducking under real dialogue, loudness/true-peak/clipping/DC measurement, listening notes → `reports/listening-notes.json`; docs/AUDIO_PROVENANCE.md).

**Audio release gate:** every production build scans `dist/` and fails if any audio file has no verified licence (`docs/AUDIO_PROVENANCE.md`); placeholder line clips are removed, while a placeholder listed in the segment manifest fails the build. So does any clip in the gitignored `public/assets/voice/` that no manifest or `provenance.json` names: delete it (Q3, 2026-10-21: the nine stale renders that broke `npm run build` in a checkout are gone; `build:clean` still builds HEAD alone). `npm run release:check` (fails while any placeholder voice remains) is the ship check.

Prototype only: `npx serve prototype` then open `/game.html` (needs internet for the Three.js CDN).

Dev builds expose a read-only debug handle, `window.__trial` (`state`, `tick`, `rush`, `practice`, `save`, `telemetry`, `mode`, `project(x, y)`, `projectAnchor('groupHead' | 'jug')`), plus a `timeScale` test hook (0.05–4×). The e2e test uses it to read state and aim the mouse; gameplay never depends on it. Add `?seed=N` for a specific seed and `?voice=0` to turn voices off for that page (not saved). `window.__trial.audio` shows what played (decoded length, start/end, peak RMS) for audio tests.

Playtest log (ROADMAP 0.8): one record per shift and per Day 1 trial (served, walk-outs, accuracy per field, pardons, time-to-serve, register wait, events, quit point) in localStorage under its own key, `nwc.telemetry.v1` (versioned, last 200 records, outside the save so no migration). Settings → Playtest log → **Export log** downloads it as `no-wukkas-log-YYYY-MM-DD.json`; **Clear log** empties it. Telemetry has no transport; the game fetches its own static assets. Built by `sim/telemetry.ts`, stored by `core/save/telemetry.ts`, wired in `app/telemetry.ts`.

## 4. Architecture and hard boundaries

```
src/
  main.ts            entry: fonts + stylesheet imports, then app/boot, or with `?listen` only the
                     daily listening challenge (ui/listen.ts, sim/challenge.ts): no three.js; keep
                     the rush and world/ out of its imports. Its docket is ui/listenResult.ts; the
                     day's first result is kept under `nwc.listen.v1` (core/save/listen.ts), outside
                     the save
  app/               wiring (DOM/three glue, no game rules): boot.ts (renderer, audio, HUDs, RAF loop),
                     context.ts (the shared App state), input.ts, title.ts, trialWiring.ts,
                     rushWiring.ts + rushView.ts, practiceWiring.ts, weekWiring.ts (shift select, shop,
                     report buttons, autosave),
                     debug.ts (window.__trial), telemetry.ts (playtest log), shared.ts
  core/              state machines (Day 1 trial.ts, Day 2 rush/ + barista.ts + speech.ts),
                     week progression and shift select glue (week/), the save store (save/),
                     latte-art practice.ts, fixed-step game clock with pause, seeded RNG; later: event bus
  sim/               PURE game logic: orders, recipe evaluation, pricing, customers, patience,
                     events, economy, stress, rating. No DOM. No three. No Date.now/Math.random.
  data/              content as data: owner lines, customers, curated orders (orders.ts), voice
                     profiles + manifest + script of every spoken line (voice/), later slang, events, shop
  world/             Three.js only: scene, café build, humans, cup visual, camera look, raycast picking
                     cafe.ts is the room (decor, surfaces, prints, street: its props and canvas textures),
                     machine.ts the espresso machine and grinder, figure.ts the body toolkit for
                     wardrobe.ts (customers' clothes and hair) and ownerBody.ts (Gaz)
  audio/             one AudioContext (manager.ts: voice/ambience/SFX buses, clips, replay, status),
                     synthesised SFX, browser-speech fallback (voice.ts)
  ui/                DOM HUD, docket, bar, modals, shop, cheat sheet; styles/ (index.css imports
                     base, title, hud, rush, latte, shop, screens)
  dev/               dev-only review pages (casting, listening lab), loaded by dev/*.html; never built
scripts/balance.ts   plays week 1 headless with skill profiles (novice/average/expert; tests/helpers/rushBot.ts SKILLS)
scripts/day2-pace.ts Day 2 pacing table from the headless rush bot (tests/helpers/rushBot.ts profiles)
scripts/voices.ts    renders every spoken line to MP3 (macOS `say` + ffmpeg) and writes the manifest
scripts/vite-dev-tools.ts  dev-server plumbing for the review pages (serves voice-auditions/, fixed save paths)
dev/                 the review pages' HTML (served by `npm run dev`; `vite build` only builds index.html)
tests/               vitest unit tests (mirror src/ paths) + e2e/ for playwright
public/assets/       audio clips, fonts, textures (bundled, never hot-linked)
```

**Rules that reviews enforce:**
1. `sim/` must never import from `world/`, `ui/`, `audio/`, `three`, or touch `window`/`document`. It takes a state and an input, and returns a new state and events. This is what makes it testable and lets `npm run balance` run in Node.
2. **All randomness goes through the seeded RNG** in `core/rng.ts`, passed in explicitly. No `Math.random()` outside `core/rng.ts`. The same seed and the same inputs must give the same day.
3. **All timing goes through the game clock.** No `setTimeout`/`setInterval` for gameplay flow (pausing must freeze everything). UI-only cosmetics such as toast fade-outs are the only exception.
4. Content lives in `data/`. Adding a drink, a slang word or a customer should not need a logic change. If it does, the data schema is missing a field.
5. `world/` reads state and renders it. It never mutates sim state directly; it emits intents (`{type:'action', id:'shot'}`) that `core/` feeds into `sim/`.
6. Save data is versioned (`save.version`). Any change to its shape ships a migration in `core/save.ts` plus a test that loads the previous version.

## 5. Conventions

- TypeScript `strict: true`, no `any` without a comment explaining why. Prefer discriminated unions for states and events.
- Money is stored in **integer cents**, never floats. Display with `Intl.NumberFormat('en-AU', {style:'currency', currency:'AUD'})`.
- Units: AUD, °C, metres (three.js world units = metres; the counter top sits at y = 1.04).
- Game time: 1 in-game day runs 06:00–14:00 (Sydney café hours) and takes about 300 real seconds at 1× speed.
- File size guideline: split files over about 400 lines by responsibility.
- Every new `sim/` function gets a unit test. Every bug fix gets a regression test first.
- Dispose three.js resources (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`) when removing meshes. Customers are spawned and removed all day.

## 6. Game-design guardrails

**Content and representation (non-negotiable):**
- The cast is multicultural on purpose. The **accent and slang are the puzzle, never the joke.** Difficult behaviour (Karen, the influencer, the entitled agent) belongs to a personality, never to an ethnicity, accent or language.
- Non-English lines (e.g. Jiwoo's Korean, 아아 = iced americano) must be natural and correct. Flag anything that reads as mockery.
- No real people. Real brands and places may appear as setting (Harbour Bridge, Woolies, a Porsche), never as logos or impersonation.

**Design pillars (use these to judge features):**
1. **Listen:** decoding Aussie English is the core skill. Features that let players skip listening need a cost.
2. **Hands:** making the drink should need timing and multitasking (shot extraction, steam temperature, two group heads), not just menu clicking.
3. **Pressure → relief:** rush-hour chaos, then a satisfying end-of-day receipt and shopping.
4. **Consequences stick:** regulars remember, reviews accumulate, and choices in events matter the next day.

**Economy:** balance changes must come with a before/after `npm run balance` diff in the PR description. Target: first car around day 2, first branch around day 7, Mosman win around days 25–35 for an average player.

## 7. Performance budget

- 60 fps on an M-series MacBook Air and ≥ 30 fps on a mid-range Android phone.
- Fewer than 150 draw calls in the café view. Merge static café geometry. Instance repeated props (cups, stools).
- No allocations in per-frame hot paths (reuse `Vector3`s, no `.map()`/spread inside `tick`).
- Shadow map ≤ 1024². Pixel ratio capped at 1.75.
- Reflections are the dearest part of a pixel: only metal and glass get the environment map (`reflectRoom`, `world/util.ts`); everything else is lit by the fill light in `cafe.ts`. The sun's shadows are drawn once (`refreshShadows` when something that casts them moves).
- Initial load under 3 MB before audio. Audio clips are lazy-loaded per day.

## 8. Known prototype issues (fix while porting)

These exist in `prototype/game.html`. Don't copy them into `src/`.
- `removeHuman()` removes meshes but never disposes geometry, materials or face canvas textures, so it **leaks memory** over a long session.
- Gameplay flow uses `setTimeout` (customer leaving, the Hamish event delay, end-of-day). These keep running while paused, which breaks rule 3.
- `Math.random()` is used everywhere, so days are not reproducible. Weather, specials and orders all need to come from the seeded RNG.
- Canvas textures with text (neon, chalkboard, window decal) are drawn before web fonts load and fall back to Impact. Redraw them after `document.fonts.ready`.
- Three.js r128 → latest migration: `outputEncoding`/`sRGBEncoding` became `outputColorSpace`/`SRGBColorSpace`. Lights are physically based by default since r155, so point-light intensities need rescaling (roughly ×π and adjusted for decay). `CapsuleGeometry` is now available for bodies.
- Voices came from `speechSynthesis`. **Done (2026-10-13):** pre-rendered clips through Web Audio, unlocked in the Start click; `speechSynthesis` is only the reported fallback. The clips are placeholders (macOS voices) until licensed recordings replace them.
- Economy: branch income grows faster than counter income, so player skill stops mattering after about day 15. This is a known design debt (Roadmap Phase 4).

## 9. Review protocol (Codex)

When asked to review a diff or PR:
1. Run `npm run typecheck && npm run lint && npm test`. If sim or economy code changed, also run `npm run balance` and compare against `main`.
2. Check the hard boundaries in §4 (imports in `sim/`, RNG, timers, save migrations).
3. Look for: wrong recipe/evaluation logic, float money, missing dispose, per-frame allocations, pause-unsafe timers, mobile input gaps (touch, iOS audio unlock), text overflow at 400 px width, and anything that breaks §6.
4. Report findings **ranked by severity**. For each one give `file:line`, a one-line summary, and a concrete failure scenario (input → wrong output). Mark anything you couldn't reproduce as *plausible* rather than *confirmed*.
5. Don't rewrite working code for style. Suggest the minimal fix. Only implement fixes when Edward asks.

## 10. Definition of done

- [ ] `typecheck`, `lint`, `test` pass; `test:e2e` passes if boot, UI or input changed
- [ ] New or changed `sim/` logic has unit tests; bugs have a regression test
- [ ] Balance diff attached if the economy, patience, spawn rates or prices changed
- [ ] Tried on iPhone Safari (`npm run dev -- --host`) if input, audio or layout changed
- [ ] `docs/ROADMAP.md` checkbox ticked; this file updated if a command or rule changed
