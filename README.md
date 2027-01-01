# THE BATMAN - Dark Knight

**Live Demo:** [https://tt-sumit.github.io/THE-BATMAN/](https://tt-sumit.github.io/THE-BATMAN/)

A cinematic Batman-themed landing page featuring an interactive HTML5 Canvas snake-trail reveal effect. Moving the cursor (or dragging on touch devices) carves smoothly through the masked foreground portrait to reveal a rotating hidden layer beneath, complete with an ember glow ring, custom crosshair reticle, balanced shuffle-bag rotation, and gamma-corrected slow fade-to-black transitions.

## Key Features

- **Interactive Reveal Trail:** Tapered radial-gradient mask erased via `destination-out` compositing on an HTML5 Canvas, fading cleanly when the cursor goes idle.
- **Ember Glow & Custom Reticle:** Subtle warm ember ring beneath the cutout and a precision red crosshair reticle replacing the default cursor.
- **Dual Balanced Shuffle Decks:** Top (mask) and bottom (reveal) image pools cycle independently using Fisher–Yates shuffle-bag decks persisted in `localStorage` so every image appears once per round with no back-to-back repeats across resets, both on refresh and on timer rotation.
- **60-Second Auto-Rotation & Manual Trigger:** Both layers automatically swap every 60 seconds, or immediately when clicking **`ENTER THE DARK →`** or pressing **`Space`**.
- **Perceptually Smooth Fade-to-Black:** 6-second gamma-corrected (sRGB 2.2) transition (~2.5s smooth dim, ~1s solid black swap, ~2.5s smooth reveal), plus a 3-second opening fade-in on page load.
- **Optimized Asset Pipeline:** Active images load first with `fetchPriority="high"` and `img.decode()`; remaining images preload during idle time and are pre-baked into viewport-sized offscreen canvases for hitch-free rendering. All imagery is stored as progressive JPEGs (~5.3 MB total).
- **Touch & Resize Support:** Handles desktop mouse, mobile touch (`touchmove`/`touchend`), and dynamic viewport resizing with zero-dimension canvas guards.

## Technology Stack

- **Core App:** HTML5, CSS3, Vanilla JavaScript (ES Modules), HTML5 Canvas 2D API
- **Typography:** Google Fonts (`Cinzel`, `Cormorant Garamond`)
- **Build & Dev Tooling:** Vite 8, TypeScript (`tsc --noEmit` for linting/type checks)
- **Testing:** Node.js built-in test runner (`node:test`)
- **CI:** GitHub Actions

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       ├── ci.yml                  # Automated check, test, lint, and build workflow
│       └── deploy-pages.yml        # Automated GitHub Pages build & deploy workflow
├── docs/
│   └── ARCHITECTURE.md             # Technical design of canvas layers, decks, and fading
├── public/
│   └── images/
│       ├── batman/                 # Foreground masked images (top layer)
│       │   ├── batman-full-mask.jpg
│       │   └── batman-open-cowl.jpg
│       └── mine/                   # Hidden reveal portraits (bottom layer)
│           ├── armchair-suit-batpin.jpg
│           ├── armchair-turtleneck.jpg
│           ├── back-trenchcoat-holding-cowl.jpg
│           ├── batcycle-helmet-jacket.jpg
│           ├── dark-knight-rooftop.jpg
│           ├── gotham-motorcycle-rider.jpg
│           ├── noir-trenchcoat-cowl.jpg
│           ├── rain-trenchcoat-batpin.jpg
│           ├── rainy-armor-sunglasses.jpg
│           ├── rainy-armor-unmasked.jpg
│           ├── rainy-rooftop-crouch.jpg
│           ├── rainy-suit-umbrella.jpg
│           ├── rooftop-ledge-lookup.jpg
│           ├── stormy-sky-batsignal.jpg
│           ├── suit-adjusting-tie.jpg
│           ├── suit-red-tie-glasses.jpg
│           ├── trenchcoat-adjusting-gloves.jpg
│           └── walking-bat-shadow.jpg
├── src/
│   ├── config/
│   │   └── media.js                # Image lists, 60s rotation timer, and trail tuning
│   ├── styles/
│   │   └── main.css                # Dark theme variables, layout, typography, animations
│   ├── utils/
│   │   ├── easing.js               # Sinusoidal easing & gamma 2.2 fade-to-black math
│   │   └── shuffleDeck.js          # Persistent balanced Fisher–Yates shuffle-bag deck
│   └── main.js                     # Canvas rendering loop, caching, preloading, input
├── tests/
│   └── core.test.mjs               # Unit tests for assets, config, decks, and easing
├── .env.example                    # Optional runtime environment variable placeholders
├── .gitignore                      # Git exclusion rules
├── bun.lock                        # Dependency lockfile
├── index.html                      # Application entry HTML and SEO/OpenGraph metadata
├── LICENSE                         # Proprietary License (All Rights Reserved)
├── metadata.json                   # Workspace app metadata
├── package.json                    # Scripts and tooling dependencies
├── README.md                       # Project documentation
├── tsconfig.json                   # TypeScript checker configuration
└── vite.config.ts                  # Vite dev/build configuration
```

## Prerequisites

- **Node.js** `20+` (Node `22` recommended; required for `node --test`)
- **npm** (or **Bun**, as `bun.lock` is included)

## Installation

```bash
git clone https://github.com/TT-sumit/THE-BATMAN.git
cd THE-BATMAN
npm install
```

*(If using Bun, you can run `bun install` instead.)*

## Environment Variables

Copy `.env.example` to `.env` if you are running inside an environment that injects runtime URLs or optional extensions:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Optional placeholder used only by hosted AI Studio runtimes. The landing page runs 100% client-side and requires no API keys. |
| `APP_URL` | No | Optional hosted base URL placeholder. Not required for local development or static deployment. |

## Development & Production Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server on port `3000` (`0.0.0.0`). |
| `npm test` | Runs unit tests in `tests/*.test.mjs` with Node's native test runner. |
| `npm run lint` | Runs TypeScript static checks (`tsc --noEmit`). |
| `npm run build` | Builds the optimized production bundle into `dist/`. |
| `npm run preview` | Serves the built `dist/` folder locally to verify production output. |
| `npm run check` | Runs `lint`, `test`, and `build` sequentially. |
| `npm run clean` | Removes generated `dist/` output. |

## Deployment

### GitHub Pages (`TT-sumit/THE-BATMAN`)

This repository includes `.github/workflows/deploy-pages.yml` configured with `VITE_BASE_PATH=/THE-BATMAN/`:

1. Push your code to the **`main`** branch of your public `TT-sumit/THE-BATMAN` repository.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Wait for the **Deploy to GitHub Pages** workflow to finish — your site will be live at:
   `https://tt-sumit.github.io/THE-BATMAN/`

### Other Static Hosts (Vercel, Netlify, Cloudflare Pages)

1. Run `npm run check` to verify linting, tests, and build succeed.
2. Deploy with:
   - **Build command:** `npm run build`
   - **Output directory:** `dist` (uses `/` as the default base path)

## Customization & Usage Examples

### Adding or Replacing Images

1. Place optimized landscape images (recommended: progressive JPEG, `1920×1080`, stripped EXIF) into:
   - `public/images/batman/` for the foreground masked layer
   - `public/images/mine/` for the hidden reveal layer
2. Register the new paths in `src/config/media.js`:

```js
export const TOP_IMAGES = [
  '/images/batman/batman-full-mask.jpg',
  '/images/batman/batman-open-cowl.jpg',
];

export const BOTTOM_IMAGES = [
  '/images/mine/suit-red-tie-glasses.jpg',
  // Add more '/images/mine/your-image.jpg' entries here
];
```

3. Run `npm test` — the test suite automatically verifies that every configured image exists in `public/`.

### Adjusting Rotation Speed or Trail Feel

Edit `ROTATION_CONFIG` and `TRAIL_CONFIG` in `src/config/media.js`:

```js
export const ROTATION_CONFIG = {
  intervalMs: 60 * 1000, // Change rotation timer (in milliseconds)
  crossfadeMs: 6000,     // Total fade-out + black hold + fade-in duration
  introDurationMs: 3000, // Opening fade-in on page load
};

export const TRAIL_CONFIG = {
  maxAgeMs: 900,         // Trail lifespan in milliseconds
  headRadius: 90,        // Brush radius at cursor head (px)
  feather: 30,           // Edge softness (px)
};
```

### Triggering Transitions Manually

- Click the **`ENTER THE DARK →`** button, or
- Press **`Space`** while the page body is focused.

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [License](LICENSE)

## License & Rights

**Copyright © 2027 TT-sumit. All Rights Reserved.**

This project is proprietary. No permission is granted to copy, fork, modify, redistribute, or use any part of this repository or its original assets without prior written permission from the owner. See [LICENSE](LICENSE) for full terms.

*Note: All references to Batman, Gotham, and Bruce Wayne belong to DC Comics / Warner Bros. Entertainment Inc.*
