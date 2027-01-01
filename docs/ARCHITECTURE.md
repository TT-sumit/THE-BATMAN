# Architecture Overview

This document explains how the interactive HTML5 Canvas experience is structured and rendered.

## Module Breakdown

- **`src/config/media.js`**: Single source of truth for top/bottom image paths, rotation interval (`60s`), transition timing (`6s` fade, `3s` intro), `localStorage` deck keys, and snake-trail geometry parameters.
- **`src/utils/shuffleDeck.js`**: Pure Fisher–Yates shuffle-bag deck with optional persistence. Guarantees every image in a pool is displayed once before the deck reshuffles, and swaps the first element of a new round if it would match the last image shown. Falls back cleanly to in-memory state if storage is unavailable or corrupted.
- **`src/utils/easing.js`**: Pure math helpers for sinusoidal easing and gamma-2.2 perceptual fade-to-black overlay opacity.
- **`src/main.js`**: Orchestrates image loading, viewport-sized canvas caching, offscreen compositing, input events, rotation scheduling, and the `requestAnimationFrame` loop.
- **`src/styles/main.css`**: Theme custom properties, 3-column hero layout, atmospheric CSS overlays (vignette & radial ember glow), typography, and button/hint animations.

## Canvas Layer Stack

Each animation frame renders back-to-front onto `#heroCanvas`:

1. **Bottom Layer (Reveal Portrait):** Current hidden image drawn from its pre-baked viewport cache, darkened slightly with `rgba(6, 4, 10, 0.30)`.
2. **Ember Glow:** Soft radial orange-red gradient anchored at the cursor head underneath the masked foreground layer.
3. **Top Layer (Masked Portrait):** Drawn onto a reusable offscreen canvas (`offTop`), copied to `offMasked`, then carved using `destination-out` compositing with the tapered radial-gradient trail mask (`offMask`). The trail mask is skipped until the bottom layer is decoded so users never punch through to empty background.
4. **Fade-to-Black Overlay:** Drawn at full viewport scale during auto-rotation, manual transitions, or initial page load using gamma-corrected opacity.
5. **Custom Cursor Reticle:** Outer ring, center dot, and crosshair ticks rendered on top of everything when the pointer is active.

## Gamma-Corrected Fade Math

Linearly interpolating black overlay alpha in sRGB makes a fade drop suddenly near 0% brightness because human perception follows an approximate power curve (`γ ≈ 2.2`). `brightnessToOverlayAlpha()` solves this by mapping desired perceived brightness `b ∈ [0, 1]` to:

```text
alpha = 1 - b^(1 / 2.2)
```

During a 6-second transition (`crossfadeMs = 6000`):
- **`0.00 – 0.42` (~2.5s):** Perceived brightness eases smoothly `1 → 0`.
- **`0.42 – 0.58` (~1.0s):** Screen rests on solid `#06060a` while the image index swaps at `0.50`.
- **`0.58 – 1.00` (~2.5s):** Perceived brightness eases smoothly `0 → 1`.

## Performance Optimizations

- **Prioritized Loading:** Only the two active starting images load immediately with `fetchPriority = 'high'`. The top image starts rendering right away without blocking on the bottom image.
- **Deferred Preloading:** Remaining images load inside `requestIdleCallback` (with a `setTimeout` fallback) so startup bandwidth is never contended.
- **Decode & Viewport Caching:** Loaded images run through `img.decode()` and are cover-fit onto viewport-sized offscreen canvases once per image/resize, avoiding per-frame JPEG resampling.
- **Reusable Offscreen Buffers:** `offTop`, `offMasked`, and `offMask` are allocated once and resized only when the viewport changes.
- **Zero-Dimension Guards:** `resize()`, `drawCoverToSize()`, and `render()` guard against `0×0` viewports during early layout passes.
