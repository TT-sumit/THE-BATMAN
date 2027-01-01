import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BOTTOM_IMAGES,
  resolveAssetUrl,
  ROTATION_CONFIG,
  TOP_IMAGES,
  TRAIL_CONFIG,
} from '../src/config/media.js';
import {
  brightnessToOverlayAlpha,
  easeInOutSine,
  getFadeToBlackAlpha,
} from '../src/utils/easing.js';
import { buildShuffledDeck, createShuffleDeck } from '../src/utils/shuffleDeck.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test('ROTATION_CONFIG uses 60-second interval and positive fade durations', () => {
  assert.equal(ROTATION_CONFIG.intervalMs, 60_000);
  assert.ok(ROTATION_CONFIG.crossfadeMs > 0);
  assert.ok(ROTATION_CONFIG.introDurationMs > 0);
  assert.ok(TRAIL_CONFIG.maxAgeMs > 0);
  assert.ok(TRAIL_CONFIG.headRadius > TRAIL_CONFIG.tailMinRadius);
});

test('all configured TOP_IMAGES and BOTTOM_IMAGES exist in public/', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  assert.ok(TOP_IMAGES.length >= 2, 'TOP_IMAGES should contain at least 2 images');
  assert.ok(BOTTOM_IMAGES.length >= 2, 'BOTTOM_IMAGES should contain at least 2 images');

  for (const imgPath of [...TOP_IMAGES, ...BOTTOM_IMAGES]) {
    const filePath = path.join(publicDir, imgPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing image asset: ${filePath}`);
  }
});

test('resolveAssetUrl handles root and GitHub Pages subpath bases cleanly', () => {
  assert.equal(resolveAssetUrl('/images/batman/batman-full-mask.jpg', '/'), '/images/batman/batman-full-mask.jpg');
  assert.equal(
    resolveAssetUrl('/images/batman/batman-full-mask.jpg', '/THE-BATMAN/'),
    '/THE-BATMAN/images/batman/batman-full-mask.jpg'
  );
  assert.equal(
    resolveAssetUrl('images/mine/dark-knight-rooftop.jpg', '/THE-BATMAN'),
    '/THE-BATMAN/images/mine/dark-knight-rooftop.jpg'
  );
});

test('buildShuffledDeck returns a full permutation and avoids repeating last index', () => {
  const count = 9;
  const deck = buildShuffledDeck(count, 4);
  assert.equal(deck.length, count);
  assert.deepEqual([...deck].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.notEqual(deck[0], 4);
});

test('createShuffleDeck shows every index once per round and avoids back-to-back repeats', () => {
  const storage = createMemoryStorage();
  const draw = createShuffleDeck('testDeck', 5, storage);

  const round1 = Array.from({ length: 5 }, () => draw());
  assert.deepEqual([...round1].sort((a, b) => a - b), [0, 1, 2, 3, 4]);

  const round2 = Array.from({ length: 5 }, () => draw());
  assert.deepEqual([...round2].sort((a, b) => a - b), [0, 1, 2, 3, 4]);
  assert.notEqual(round2[0], round1[round1.length - 1]);
});

test('createShuffleDeck persists across instances and recovers from invalid storage data', () => {
  const storage = createMemoryStorage();
  const drawA = createShuffleDeck('persistDeck', 3, storage);
  const first = drawA();

  const drawB = createShuffleDeck('persistDeck', 3, storage);
  const second = drawB();
  const third = drawB();
  assert.deepEqual([first, second, third].sort((a, b) => a - b), [0, 1, 2]);

  storage.setItem('persistDeck', '{broken-json');
  const recovered = drawB();
  assert.ok(recovered >= 0 && recovered < 3);
});

test('createShuffleDeck respects isLoadedFn predicate without consuming unloaded item', () => {
  const storage = createMemoryStorage();
  const draw = createShuffleDeck('predicateDeck', 4, storage);

  const blocked = draw(() => false);
  assert.equal(blocked, -1);

  const allowed = draw(() => true);
  assert.ok(allowed >= 0 && allowed < 4);
});

test('easing and perceptual fade helpers stay bounded and hit expected landmarks', () => {
  assert.equal(easeInOutSine(0), 0);
  assert.ok(Math.abs(easeInOutSine(0.5) - 0.5) < 1e-12);
  assert.equal(easeInOutSine(1), 1);

  assert.equal(brightnessToOverlayAlpha(1), 0);
  assert.equal(brightnessToOverlayAlpha(0), 1);
  assert.ok(brightnessToOverlayAlpha(0.5) > 0 && brightnessToOverlayAlpha(0.5) < 0.5);

  assert.equal(getFadeToBlackAlpha(0), 0);
  assert.equal(getFadeToBlackAlpha(0.5), 1);
  assert.equal(getFadeToBlackAlpha(1), 0);
});
