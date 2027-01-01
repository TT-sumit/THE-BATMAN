/**
 * Balanced Fisher-Yates shuffle-bag deck with optional localStorage persistence.
 * Guarantees every item is shown once per cycle and prevents back-to-back repeats
 * across cycle boundaries.
 */

/**
 * Builds a shuffled array of indices [0 .. count - 1].
 * If `avoidFirst` matches the first item in a multi-item deck, it is swapped
 * with a random later index to prevent immediate repeats across resets.
 *
 * @param {number} count
 * @param {number} [avoidFirst=-1]
 * @param {() => number} [rng=Math.random]
 * @returns {number[]}
 */
export function buildShuffledDeck(count, avoidFirst = -1, rng = Math.random) {
  const deck = [];
  for (let i = 0; i < count; i++) deck.push(i);

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }

  if (deck.length > 1 && deck[0] === avoidFirst) {
    const swapWith = 1 + Math.floor(rng() * (deck.length - 1));
    const tmp = deck[0];
    deck[0] = deck[swapWith];
    deck[swapWith] = tmp;
  }

  return deck;
}

/**
 * Creates a persistent shuffle-bag drawer bound to a storage key.
 * Falls back cleanly to in-memory state if storage is unavailable or blocked.
 *
 * @param {string} storageKey
 * @param {number} count
 * @param {{ getItem: (k: string) => string | null, setItem: (k: string, v: string) => void } | null} [storage]
 * @param {() => number} [rng=Math.random]
 * @returns {(isLoadedFn?: (idx: number) => boolean) => number}
 */
export function createShuffleDeck(storageKey, count, storage, rng = Math.random) {
  const store = storage === undefined
    ? (typeof localStorage !== 'undefined' ? localStorage : null)
    : storage;

  let memoryDeck = { queue: [], lastIdx: -1, total: count };

  function load() {
    if (!store) return memoryDeck;
    try {
      const raw = store.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          parsed.total === count &&
          Array.isArray(parsed.queue) &&
          typeof parsed.lastIdx === 'number'
        ) {
          const validQueue = parsed.queue.filter(
            (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < count
          );
          memoryDeck = { queue: validQueue, lastIdx: parsed.lastIdx, total: count };
          return memoryDeck;
        }
      }
    } catch {
      // Ignore storage access or JSON parse errors and fall back to memoryDeck
    }
    return memoryDeck;
  }

  function save(state) {
    memoryDeck = state;
    if (!store) return;
    try {
      store.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota or security errors
    }
  }

  return function drawNext(isLoadedFn) {
    if (count <= 0) return 0;
    const state = load();

    if (state.total !== count || state.queue.length === 0) {
      state.queue = buildShuffledDeck(count, state.lastIdx, rng);
      state.total = count;
    }

    const candidate = state.queue[0];
    if (isLoadedFn && !isLoadedFn(candidate)) {
      return -1;
    }

    state.queue.shift();
    state.lastIdx = candidate;
    save(state);
    return candidate;
  };
}
