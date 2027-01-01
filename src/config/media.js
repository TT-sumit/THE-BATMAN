/**
 * Media paths and runtime configuration for the interactive Batman canvas experience.
 * Add or remove image paths here after placing optimized files inside `public/images/`.
 */

export const TOP_IMAGES = [
  '/images/batman/batman-full-mask.jpg',
  '/images/batman/batman-open-cowl.jpg',
];

export const BOTTOM_IMAGES = [
  '/images/mine/suit-red-tie-glasses.jpg',
  '/images/mine/suit-adjusting-tie.jpg',
  '/images/mine/noir-trenchcoat-cowl.jpg',
  '/images/mine/rain-trenchcoat-batpin.jpg',
  '/images/mine/armchair-turtleneck.jpg',
  '/images/mine/dark-knight-rooftop.jpg',
  '/images/mine/gotham-motorcycle-rider.jpg',
  '/images/mine/walking-bat-shadow.jpg',
  '/images/mine/stormy-sky-batsignal.jpg',
  '/images/mine/rooftop-ledge-lookup.jpg',
  '/images/mine/batcycle-helmet-jacket.jpg',
  '/images/mine/trenchcoat-adjusting-gloves.jpg',
  '/images/mine/rainy-rooftop-crouch.jpg',
  '/images/mine/armchair-suit-batpin.jpg',
  '/images/mine/back-trenchcoat-holding-cowl.jpg',
  '/images/mine/rainy-armor-sunglasses.jpg',
  '/images/mine/rainy-armor-unmasked.jpg',
  '/images/mine/rainy-suit-umbrella.jpg',
];

/**
 * Prefixes a public asset path with the active Vite base URL so images resolve
 * both at root (`/`) and on GitHub Pages subpaths (e.g. `/THE-BATMAN/`).
 * Falls back to `/` outside Vite (such as Node unit tests).
 * @param {string} assetPath
 * @param {string} [baseUrl]
 * @returns {string}
 */
export function resolveAssetUrl(assetPath, baseUrl) {
  const viteBase = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.BASE_URL
    : undefined;
  const rawBase = baseUrl || viteBase || '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}${assetPath.replace(/^\/+/, '')}`;
}

export const ROTATION_CONFIG = {
  intervalMs: 60 * 1000,   // Auto-rotate both image layers every 60 seconds
  crossfadeMs: 6000,       // ~2.5s smooth fade out -> ~1.0s solid black -> ~2.5s smooth fade in
  introDurationMs: 3000,   // Opening fade-in from black on page load/refresh
  blackColor: '#06060a',
  blackRgb: '6, 6, 10',
  topDeckKey: 'batmanTopDeck',
  bottomDeckKey: 'batmanRevealDeck',
};

export const TRAIL_CONFIG = {
  maxAgeMs: 900,           // How long each trail point remains visible
  headRadius: 90,          // Brush width at the cursor head (px)
  tailMinRadius: 8,        // Minimum radius at the trail tail (px)
  feather: 30,             // Soft-edge gradient feathering (px)
  idleDelayMs: 100,        // Idle threshold before trail begins fading
  idleFadeSpeed: 0.04,     // Opacity reduction per frame when idle
  activeFadeInSpeed: 0.12, // Opacity recovery per frame while moving
  minPointDistanceSq: 16,  // Minimum squared pixel distance between logged trail points (4px)
  maxPoints: 250,          // Upper bound on active trail points
};
