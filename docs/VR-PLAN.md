# VR mode plan (WebXR prototype)

Status: **prototype, phase V1 in progress** (branch `feat/vr-espresso-pour`). Owner: Edward.
Decision (2026-12-18): the flat game stays the main product. VR is an **extra mode** we test on
Edward's Quest. If pulling a shot and pouring by hand is clearly more fun in VR, VR gets more
weight later. Nothing here may break or slow down the flat game.

## 1. Goal of the prototype

One question: *is making a flat white with your hands in VR more fun than with a mouse?*

The smallest loop that answers it:

1. Grab the portafilter, put it in the grinder, hold the grind button to dose (18–20 g).
2. Lock the portafilter into the group head, put a cup under the spout.
3. Press the brew button to start the shot, press it again to stop (25–31 barista seconds).
4. Pick the cup up in one hand and the milk jug in the other (milk is already steamed: silky).
5. Tilt the jug to pour. Height, aim and tilt are your real hand. Draw a heart.
6. Put the cup on the pass (the service mat). The board scores it. Press reset to go again.

Out of scope for V1: steaming, customers, orders, money, the week, locomotion beyond a slide
along the counter, hand tracking, Quest Store packaging.

## 2. How it runs

- **Separate entry page:** `vr.html` → `src/vr/main.ts`. `index.html` and `src/app/boot.ts` are
  not touched (boot.ts is a known merge-conflict spot). Vite builds both pages
  (`build.rollupOptions.input`).
- **Three.js WebXR** (`renderer.xr`, `VRButton`), reference space `local-floor`. No new runtime
  dependency.
- **HTTPS for the headset:** WebXR needs a secure context, and the Quest reaches the Mac over the
  LAN IP, so `npm run dev:vr` starts Vite with `--host` and a self-signed certificate
  (`@vitejs/plugin-basic-ssl`, dev dependency, only active when `NWC_HTTPS=1`). Plain `npm run dev`
  is unchanged.
- **Desktop preview:** opening `/vr.html` without a headset shows the same bar from a fixed
  standing view with two simulated hands. `?auto=1` plays the whole loop by itself (a scripted
  bot driving the simulated hands): it is the cloud smoke test and the screenshot source.
- Dev handle: `window.__vr` (state, hands, step) in dev builds, like `window.__trial`.

### Opening it on the Quest

1. Mac and Quest on the same Wi-Fi. On the Mac: `npm run dev:vr`. It prints
   `https://<mac-ip>:5183/vr.html`.
2. In the Quest Browser open that address. Accept the certificate warning
   (Advanced → Proceed). Press **Enter VR**.
3. Alternative without the warning: USB + `adb reverse tcp:5183 tcp:5183`, then open
   `https://localhost:5183/vr.html` (localhost still needs the dev cert; accept once).

## 3. Code layout and boundaries

AGENTS.md §4 still holds. Pure logic is testable in Node; only `src/vr/` touches three or WebXR.

```
vr.html                    VR entry page (canvas + Enter VR button)
src/sim/vr/pourPose.ts     PURE: jug pose relative to the cup → PourInput (aim, height, flow from
                           tilt and milk left). Unit-tested.
src/core/vrBar.ts          the VR bar state machine: where the portafilter and cup are, grind,
                           shot, pour, serve, score, reset. Drives sim/espresso + sim/latte.
                           Fixed step, no DOM, no three. Unit-tested.
src/vr/main.ts             entry: renderer + xr, café room (world/cafe), rig, frame loop,
                           fixed-step clock, desktop preview
src/vr/context.ts          shared interfaces: VrContext, VrSystem, VrHand (see §4)
src/vr/systems.ts          list of extra systems; sibling features register here (one line each)
src/vr/input.ts            XR controllers → VrHand (grip pose, trigger, squeeze, stick, haptics)
src/vr/simHands.ts         desktop simulated hands + the ?auto=1 bot
src/vr/grab.ts             grabbables, snap zones, poke buttons
src/vr/props.ts            VR props: grinder, machine, portafilter, cup (with world/coffeeSurface),
                           jug, buttons, streams
src/vr/board.ts            world-space canvas board: steps, dose, shot timer, score
src/vr/host.ts + presentation   sibling PR #8 (order board, spatial voices; docs/VR-PRESENTATION.md)
tests/sim/vrPourPose.test.ts, tests/core/vrBar.test.ts
```

Rules specific to VR:

- `src/vr/` reads `VrBar` state and emits `VrBarInput`; it never writes bar state (rule 5).
- Fixed step through `core/clock` (`STEP` = 1/60) even though the headset renders at 72–90 Hz.
- No allocations in the XR frame loop (reuse vectors). Shadows off in VR. Target 72 fps on
  Quest 2/3: < 100 draw calls, pixel ratio from the XR framebuffer (scale 1.0), foveation 1.
- Haptics are cosmetic and may use real time.

## 4. Shared interfaces (for parallel threads)

```ts
// src/vr/context.ts
export interface VrSystem {
  update(dt: number, now: number): void; // called once per rendered frame
  dispose?(): void;
}
export interface VrHand {
  side: 'left' | 'right';
  connected: boolean;
  grip: THREE.Object3D;   // world pose of the hand (grip space)
  tip: THREE.Vector3;     // world position used for poking buttons
  trigger: number;        // 0–1
  squeeze: number;        // 0–1
  stick: { x: number; y: number };
  pulse(intensity: number, ms: number): void;
}
export interface VrContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera; // the XR camera while presenting
  rig: THREE.Group;                // player origin; slides along the counter
  listener: THREE.AudioListener;   // attached to the camera
  hands: readonly VrHand[];
  bar: Readonly<VrBar>;            // core/vrBar state, read only
  onBarEvent(cb: (e: VrBarEvent) => void): void;
  anchors: { counterTopY: number; orderPanel: THREE.Vector3; customerSpot: THREE.Vector3 };
  addSystem(s: VrSystem): void;
}
// src/vr/systems.ts
export const VR_SYSTEMS: ((ctx: VrContext) => VrSystem)[] = [ /* one line per feature */ ];
```

**Joining PR #8 (order board + spatial audio):** it exports `createVrPresentation(ctx, { getRush,
audio, crowd })` against a structural `VrHost` (`scene`, `camera`, `anchors?.orderPanel`) that
`VrContext` satisfies. Add it as one line in `systems.ts` once a Rush runs in VR (V3); until then
the bar has no orders. Both branches define `VrSystem`: keep one (`src/vr/context.ts`) when merging.
Voices must go through the game's `AudioManager` context, whose listener PR #8 moves with the camera;
`ctx.listener` (a `THREE.AudioListener`, its own AudioContext) is only for bar SFX.

`VrBarEvent` covers `grindStart`, `grindStop`, `lock`, `shotStart`, `shotStop`, `pourStart`,
`pourStop`, `served` (with the score) and `reset`, for sound and UI.

## 5. Phases and who builds what

| Phase | What | Thread / agent | Model |
|---|---|---|---|
| V1 | Plan, entry, XR input, grabbing, shot + pour loop, board, desktop bot | "Build VR espresso and pour prototype" | Opus |
| V1 | World-space order panel + positional customer voices (`src/vr/orders/`, `src/vr/audio/`) | "Add VR order display and spatial audio" | Sonnet |
| V1 | Terminal handoff guide (agents, skills, agy review) | "Write agy terminal handoff guide" | Sonnet |
| V2 | Steaming by hand (jug under the wand, depth = real hand height, valve on trigger) | next | Opus |
| V2 | Tamping, knock box, cup stack, hand tracking (pinch to grab) | next | Sonnet |
| V3 | One customer in VR: hear the order, make it, hand it over; Day 2 rush in VR | after Edward's verdict | Opus |

Split rule of thumb: **Opus** for feel-critical interaction and state machines (grab, pour
mapping, loop logic); **Sonnet** for self-contained modules with a clear interface (panels, audio,
props, docs, tests for an existing API).

## 6. Review (agy / Codex) checklist for VR PRs

1. `npm run typecheck && npm run lint && npm test` green; `npm run build` builds both pages.
2. `src/sim/vr/` and `src/core/vrBar.ts` import nothing from three, DOM, `src/vr/` or `world/`.
3. No `Math.random`, no gameplay `setTimeout`; fixed steps through `core/clock`.
4. XR loop: no per-frame allocations, shadows off in VR, draw calls < 100 (`renderer.info`).
5. Flat game untouched: `index.html`, `src/app/` unchanged, or the change is explained.
6. Desktop preview `?auto=1` reaches "served" with a score (headless smoke).
7. Edward's headset check (only a human can do this): enter VR, grab, grind, shot, pour, serve,
   reset; note comfort, reach, and whether it is more fun than the mouse.

## 7. Questions for Edward after the first headset test

- Which Quest (2, 3, Pro)? Controllers or hands?
- Was the counter at a comfortable height and reach? (The rig can be raised and slid.)
- Is pouring by tilting the jug more fun than the mouse version? Too hard, too easy?
- Go on to V2 (steaming by hand), or stop here?
