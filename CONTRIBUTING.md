# Contributing

Thank you for your interest in improving **THE BATMAN - Dark Knight**!

## Getting Started

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```

## Guidelines

- **Keep changes focused:** Make small, well-scoped pull requests that preserve existing animations, visual balance, and responsiveness.
- **Follow existing conventions:**
  - Keep configuration in `src/config/`.
  - Keep pure, testable logic in `src/utils/`.
  - Keep styling in `src/styles/main.css` (avoid inline styles).
  - Use LF line endings and clean, descriptive variable/file names.
- **Image assets:**
  - Optimize new images before committing (recommended: progressive JPEG, max `1920×1080`, metadata stripped, reasonable file size).
  - Never commit unused images, personal EXIF metadata, or private credentials.
  - Register new assets in `src/config/media.js` and ensure `npm test` passes.

## Verification Before Opening a Pull Request

Run the full check suite locally and confirm all steps pass:

```bash
npm run check
```

This runs:
1. `npm run lint` (`tsc --noEmit`)
2. `npm test` (`node --test tests/*.test.mjs`)
3. `npm run build` (`vite build`)

You can also visually inspect the production output with:

```bash
npm run preview
```

## Reporting Issues

Open a GitHub issue with:
- A clear description of the bug or enhancement.
- Steps to reproduce (for bugs).
- Browser, OS, and viewport size if visual or canvas-related.
