/**
 * Easing and perceptual luminance helpers for smooth sRGB fade transitions.
 */

/**
 * Smooth sinusoidal ease-in-out curve for normalized progress t in [0, 1].
 * @param {number} t
 * @returns {number}
 */
export function easeInOutSine(t) {
  const clamped = Math.min(1, Math.max(0, t));
  return (-(Math.cos(Math.PI * clamped) - 1) / 2) || 0;
}

/**
 * Converts perceived linear brightness [0, 1] into an sRGB black-overlay alpha
 * using gamma 2.2 compensation so fades darken and brighten evenly to the human eye.
 * @param {number} brightness
 * @returns {number}
 */
export function brightnessToOverlayAlpha(brightness) {
  const clamped = Math.min(1, Math.max(0, brightness));
  return 1 - Math.pow(clamped, 1 / 2.2);
}

/**
 * Computes the black overlay alpha at a given normalized fade progress [0, 1].
 *   0.00 -> 0.42 (~2.5s): perceived brightness eases from 100% -> 0%
 *   0.42 -> 0.58 (~1.0s): brief rest on solid black while image swaps cleanly
 *   0.58 -> 1.00 (~2.5s): perceived brightness eases from 0% -> 100%
 * @param {number} rawProgress
 * @returns {number}
 */
export function getFadeToBlackAlpha(rawProgress) {
  const p = Math.min(1, Math.max(0, rawProgress));
  if (p <= 0 || p >= 1) return 0;

  let brightness = 0;
  if (p < 0.42) {
    brightness = 1 - easeInOutSine(p / 0.42);
  } else if (p > 0.58) {
    brightness = easeInOutSine((p - 0.58) / 0.42);
  }
  return brightnessToOverlayAlpha(brightness);
}
