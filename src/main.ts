// Entry: the bundled fonts and the stylesheet, then one of two ways in. `?listen` opens the daily
// listening challenge (src/ui/listen.ts) on its own: no three.js, no café. Anything else boots the
// game (src/app/boot.ts builds the café, wires input → the active day → view, and owns the frame
// loop). Both are loaded on demand, so neither downloads the other.

import '@fontsource/bowlby-one/400.css';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/800.css';
import './ui/styles/index.css';

if (new URLSearchParams(location.search).has('listen'))
  void import('./ui/listen').then((m) => m.openListen());
else void import('./app/boot').then((m) => m.boot());
