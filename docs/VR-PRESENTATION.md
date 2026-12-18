# VR presentation layer: order board and spatial voices

Modules (all new, the flat game never loads them unless `?vrpreview=1`):

- `src/vr/host.ts`: `VrHost { scene, camera, anchors?.orderPanel }` and `VrSystem { update, dispose }`. The VR shell's context satisfies `VrHost` structurally.
- `src/vr/orders/`: `boardModel.ts` (pure: Rush → chips + tickets), `boardCanvas.ts` (paints it, headset-sized text), `orderPanel.ts` (world-space panel, eases to face the head, repaints only when `boardKey` changes).
- `src/vr/audio/`: `spatialVoice.ts` puts a `PannerNode` (HRTF) per speaker in front of the voice analyser through `AudioManager.voiceRoute`; `locate.ts` says where each speaker is (customers via `Crowd.mouthPos`, Gaz at `LAYOUT.owner`); `pose.ts` feeds the head pose to the context's listener.
- `src/vr/index.ts`: `createVrPresentation(host, { getRush, audio, crowd })` → one `VrSystem`.

Hooks into existing files (small, inert by default): `AudioManager.voiceRoute` (null = voices connect straight to the analyser as before), `Crowd.mouthPos`, and a `?vrpreview=1` block in `app/boot.ts` that shows the board and the positional voices in the flat view.

## Plugging into the VR shell

```ts
const pres = createVrPresentation(ctx, { getRush: () => rush, audio, crowd });
ctx.addSystem(pres);
```

- The listener is the game's own AudioContext listener, driven from `host.camera` (in XR: the pose camera). Do not also use `THREE.AudioListener`: it makes a second AudioContext.
- Pass `anchors.orderPanel` to place the board; default is beside the pass at (0.35, 1.5, -0.95).
- Voices are never louder than the flat game's (reference distance 1.2 m), only quieter with distance.

## Not done yet

- No Quest test (no headset here): board legibility and distances need a look in the headset.
- The board doesn't mark misheard fields after a hand-back (the flat rail does); it shows "Handed back ×n".
- Only speakers the crowd can place are positional; anyone else stays flat.
