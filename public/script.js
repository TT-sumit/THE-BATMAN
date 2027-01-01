/* IMAGES HERE */
const TOP_IMAGES = [            // Top layers (Batman mask) — rotated every 1 minute
  "/images/batman/batman-full-mask.jpg",
  "/images/batman/batman-open-cowl.jpg",
];
const BOTTOM_IMAGES = [         // Bottom layers (your portraits) — rotated every 1 minute
  "/images/mine/suit-red-tie-glasses.jpg",
  "/images/mine/suit-adjusting-tie.jpg",
  "/images/mine/noir-trenchcoat-cowl.jpg",
  "/images/mine/rain-trenchcoat-batpin.jpg",
  "/images/mine/armchair-turtleneck.jpg",
  "/images/mine/dark-knight-rooftop.jpg",
  "/images/mine/gotham-motorcycle-rider.jpg",
  "/images/mine/walking-bat-shadow.jpg",
  "/images/mine/stormy-sky-batsignal.jpg",
];
const ROTATE_INTERVAL_MS = 60 * 1000; // 1 minute
const CROSSFADE_MS       = 3000;      // full fog roll-in -> swap -> part & reveal duration


(function () {

  /*  SNAKE TRAIL CONFIG effect */
  const TRAIL_MAX_AGE   = 900;   // ms  — how long each trail point lives
  const TRAIL_RADIUS    = 90;    // px  — brush width at the snake's head
  const TRAIL_MIN_RAD   = 8;     // px  — minimum radius at the tail
  const TRAIL_FEATHER   = 30;    // px  — soft-edge feathering amount
  const IDLE_FADE_SPEED = 0.04;  // 0–1 — how fast trail fades when stopped


  const canvas = document.getElementById('heroCanvas');
  const ctx    = canvas.getContext('2d');

  let W, H, rafId;
  let trail        = [];   // array of { x, y, t }
  let mouse        = null; // current cursor position
  let lastMoveTime = 0;    // timestamp of last mousemove
  let globalAlpha  = 1;    // master opacity of the entire trail mask

 
  let topLoaded = false;
  let botLoaded = false;
  let started   = false;

  function buildShuffledDeck(count, avoidFirst) {
    const deck = [];
    for (let i = 0; i < count; i++) deck.push(i);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    if (deck.length > 1 && deck[0] === avoidFirst) {
      const swapWith = 1 + Math.floor(Math.random() * (deck.length - 1));
      const tmp = deck[0];
      deck[0] = deck[swapWith];
      deck[swapWith] = tmp;
    }
    return deck;
  }

  function createShuffleDeck(storageKey, count) {
    let memoryDeck = { queue: [], lastIdx: -1, total: count };

    function load() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed &&
            parsed.total === count &&
            Array.isArray(parsed.queue) &&
            typeof parsed.lastIdx === 'number'
          ) {
            const validQueue = parsed.queue.filter(
              n => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < count
            );
            memoryDeck = { queue: validQueue, lastIdx: parsed.lastIdx, total: count };
            return memoryDeck;
          }
        }
      } catch {}
      return memoryDeck;
    }

    function save(state) {
      memoryDeck = state;
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
      } catch {}
    }

    return function drawNext(isLoadedFn) {
      if (count === 0) return 0;
      const state = load();
      if (state.total !== count || state.queue.length === 0) {
        state.queue = buildShuffledDeck(count, state.lastIdx);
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

  const drawNextTop = createShuffleDeck('batmanTopDeck', TOP_IMAGES.length);
  const drawNextBot = createShuffleDeck('batmanRevealDeck', BOTTOM_IMAGES.length);

  const startTopIdx    = drawNextTop();
  let currentTopIdx    = startTopIdx;
  let nextTopIdx       = startTopIdx;
  let topFadeStart     = 0;
  let introFogStart    = 0;
  let introFogClouds   = [];

  const startBotIdx    = drawNextBot();
  let currentBotIdx    = startBotIdx;
  let nextBotIdx       = startBotIdx;
  let crossfadeStart   = 0;

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  /* VIEWPORT-SIZED IMAGE CACHES (eliminates 2688×1512 decode stalls & black frames) */
  const topImages  = new Array(TOP_IMAGES.length).fill(null);
  const botImages  = new Array(BOTTOM_IMAGES.length).fill(null);
  const topCaches  = new Array(TOP_IMAGES.length).fill(null);
  const botCaches  = new Array(BOTTOM_IMAGES.length).fill(null);
  let cachesW = 0;
  let cachesH = 0;
  let bgPreloadStarted = false;

  function bakeCache(img, targetW, targetH, fillBg) {
    if (!img || !img.complete || img.naturalWidth === 0 || targetW <= 0 || targetH <= 0) {
      return null;
    }
    const off = document.createElement('canvas');
    off.width  = targetW;
    off.height = targetH;
    const c = off.getContext('2d');
    if (fillBg) {
      c.fillStyle = fillBg;
      c.fillRect(0, 0, targetW, targetH);
    }
    drawCoverToSize(c, img, targetW, targetH, 0.5);
    return off;
  }

  function rebuildAllCaches() {
    if (W <= 0 || H <= 0) return;
    if (cachesW === W && cachesH === H) return;
    cachesW = W;
    cachesH = H;
    for (let i = 0; i < topImages.length; i++) {
      if (isDecoded(topImages[i])) {
        topCaches[i] = bakeCache(topImages[i], W, H, '#06060a');
      }
    }
    for (let i = 0; i < botImages.length; i++) {
      if (isDecoded(botImages[i])) {
        botCaches[i] = bakeCache(botImages[i], W, H, null);
      }
    }
  }

  function isDecoded(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0 && img.dataset.decoded === '1');
  }

  function isCacheReady(caches, idx) {
    return Boolean(caches[idx] && caches[idx].width > 0 && caches[idx].height > 0);
  }

  function loadSingleImage(list, caches, idx, src, fillBg, highPriority, onReady) {
    if (list[idx]) return list[idx];
    const img = new Image();
    img.decoding = 'async';
    if (highPriority && 'fetchPriority' in img) {
      img.fetchPriority = 'high';
    }
    img.dataset.decoded = '0';
    img.onload = () => {
      const finalize = () => {
        img.dataset.decoded = '1';
        if (W > 0 && H > 0) {
          caches[idx] = bakeCache(img, W, H, fillBg);
        }
        if (onReady) onReady(img);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(finalize).catch(finalize);
      } else {
        finalize();
      }
    };
    img.onerror = () => console.error('Could not load image: ' + src);
    img.src = src;
    list[idx] = img;
    return img;
  }

  // Defer preloading the remaining ~30 MB of images until AFTER first paint
  // so the active top & bottom images load immediately without competing bandwidth.
  function startBackgroundPreload() {
    if (bgPreloadStarted) return;
    bgPreloadStarted = true;
    const schedule = window.requestIdleCallback
      ? (fn) => window.requestIdleCallback(fn, { timeout: 1500 })
      : (fn) => setTimeout(fn, 250);

    schedule(() => {
      TOP_IMAGES.forEach((src, idx) => {
        if (idx !== startTopIdx) {
          loadSingleImage(topImages, topCaches, idx, src, '#06060a', false);
        }
      });
      BOTTOM_IMAGES.forEach((src, idx) => {
        if (idx !== startBotIdx) {
          loadSingleImage(botImages, botCaches, idx, src, null, false);
        }
      });
    });
  }

  // Prioritize the two active images first for instant display (no black screen)
  loadSingleImage(topImages, topCaches, startTopIdx, TOP_IMAGES[startTopIdx], '#06060a', true, () => {
    topLoaded = true;
    tryStart();
  });
  loadSingleImage(botImages, botCaches, startBotIdx, BOTTOM_IMAGES[startBotIdx], null, true, () => {
    botLoaded = true;
    tryStart();
  });

  /* GOTHAM FOG SPRITES (pre-baked once for silky-smooth 60fps transitions) */
  function createFogSprite(r, g, b, peakAlpha) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0,    `rgba(${r},${g},${b},${peakAlpha})`);
    grad.addColorStop(0.32, `rgba(${r},${g},${b},${peakAlpha * 0.72})`);
    grad.addColorStop(0.65, `rgba(${r},${g},${b},${peakAlpha * 0.28})`);
    grad.addColorStop(1,    `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  const fogLightSprite = createFogSprite(18, 18, 22, 0.72);  // soft black shadow smoke
  const fogDarkSprite  = createFogSprite(6, 6, 10, 0.88);    // deep obsidian black smoke
  const fogEmberSprite = createFogSprite(36, 12, 12, 0.25);  // whisper of dark ember shadow

  let topFogClouds = [];
  let botFogClouds = [];

  function spawnFogClouds(includeEmber) {
    const clouds = [];
    const total = 18;
    for (let i = 0; i < total; i++) {
      const fromLeft = i % 2 === 0;
      const lane = i / (total - 1);
      // Roll in from edges toward center, then drift onward past center as fog clears
      const startX = fromLeft ? -0.35 + Math.random() * 0.25 : 1.10 + Math.random() * 0.25;
      const midX   = 0.18 + Math.random() * 0.64;
      const endX   = fromLeft ? 0.95 + Math.random() * 0.40  : -0.35 + Math.random() * 0.40;
      const yBase  = 0.05 + lane * 0.90 + (Math.random() - 0.5) * 0.16;
      const driftY = (Math.random() - 0.5) * 0.12;
      const scale0 = 0.72 + Math.random() * 0.30;
      const scale1 = 1.05 + Math.random() * 0.42;
      let sprite = i % 3 === 0 ? fogDarkSprite : fogLightSprite;
      if (includeEmber && (i === 5 || i === 11)) {
        sprite = fogEmberSprite;
      }
      clouds.push({
        sprite,
        startX,
        midX,
        endX,
        yBase,
        driftY,
        scale0,
        scale1,
        opacity: 0.78 + Math.random() * 0.22,
      });
    }
    return clouds;
  }

  function triggerTopTransition() {
    const now = performance.now();
    if (TOP_IMAGES.length >= 2 && nextTopIdx === currentTopIdx) {
      const candidateTop = drawNextTop(idx => isCacheReady(topCaches, idx));
      if (candidateTop >= 0 && candidateTop !== currentTopIdx) {
        nextTopIdx = candidateTop;
        topFadeStart = now;
        topFogClouds = spawnFogClouds(true);
      }
    }
  }

  function triggerBotTransition() {
    const now = performance.now();
    if (BOTTOM_IMAGES.length >= 2 && nextBotIdx === currentBotIdx) {
      const candidateBot = drawNextBot(idx => isCacheReady(botCaches, idx));
      if (candidateBot >= 0 && candidateBot !== currentBotIdx) {
        nextBotIdx = candidateBot;
        crossfadeStart = now;
        botFogClouds = spawnFogClouds(false);
      }
    }
  }

  function triggerBothTransitions() {
    triggerTopTransition();
    triggerBotTransition();
  }

  // Click "ENTER THE DARK" or press Space to trigger the fog transition immediately
  const enterBtn = document.querySelector('.btn-enter');
  if (enterBtn) {
    enterBtn.addEventListener('click', (e) => {
      e.preventDefault();
      triggerBothTransitions();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      triggerBothTransitions();
    }
  });

  function scheduleRotation() {
    if (TOP_IMAGES.length < 2 && BOTTOM_IMAGES.length < 2) return;
    setInterval(triggerBothTransitions, ROTATE_INTERVAL_MS);
  }

  function tryStart() {
    // Start rendering as soon as the top image is ready — no waiting on bottom!
    if (!started && (topLoaded || (topLoaded && botLoaded))) {
      started = true;
      resize();
      rebuildAllCaches();
      // Play a dramatic opening fog parting immediately on load/refresh
      introFogClouds = spawnFogClouds(true);
      introFogStart  = performance.now();
      scheduleRotation();
      loop();
      canvas.classList.add('ready');
      startBackgroundPreload();
    } else if (started && botLoaded) {
      rebuildAllCaches();
    }
  }

  /* REUSABLE OFFSCREEN CANVASES (prevents GC hitches during fades) */
  const offTop    = document.createElement('canvas');
  const ctxTop    = offTop.getContext('2d');
  const offMasked = document.createElement('canvas');
  const ctxMasked = offMasked.getContext('2d');
  const offMask   = document.createElement('canvas');
  const ctxMask   = offMask.getContext('2d');

  function syncOffscreenSize(w, h) {
    if (offTop.width !== w || offTop.height !== h) {
      offTop.width = offMasked.width = offMask.width = w;
      offTop.height = offMasked.height = offMask.height = h;
    }
  }

  /* RESIZE */
  function resize() {
    const nextW = window.innerWidth  || canvas.clientWidth  || document.documentElement.clientWidth  || 0;
    const nextH = window.innerHeight || canvas.clientHeight || document.documentElement.clientHeight || 0;
    W = canvas.width  = nextW;
    H = canvas.height = nextH;
    if (W > 0 && H > 0) {
      syncOffscreenSize(W, H);
      rebuildAllCaches();
    }
  }
  window.addEventListener('resize', () => {
    resize();
    if (!started) return;
    cancelAnimationFrame(rafId);
    loop();
  });

  /* COVER-FIT  */
  function drawCoverToSize(c, img, targetW, targetH, alignY = 0.5) {
    if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0 || targetW <= 0 || targetH <= 0) {
      return;
    }
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = targetW / targetH;
    let sw, sh, sx, sy;

    if (ir > cr) {
      // Image is wider than canvas — crop sides
      sh = img.naturalHeight;
      sw = sh * cr;
      sx = (img.naturalWidth - sw) / 2;
      sy = 0;
    } else {
      // Image is taller than canvas — crop top/bottom
      sw = img.naturalWidth;
      sh = sw / cr;
      sx = 0;
      sy = (img.naturalHeight - sh) * alignY;
    }

    c.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  }

  /* FOG CURTAIN SWAP (old image -> dense fog completely covers -> new image emerges as fog parts) */
  function drawLayerWithFade(targetCtx, caches, currentIdx, nextIdx, fadeStart, perfNow, enableZoom) {
    const cur = caches[currentIdx];
    const hasCur = Boolean(cur && cur.width > 0 && cur.height > 0);
    const nxt = nextIdx !== currentIdx ? caches[nextIdx] : null;
    const hasNxt = Boolean(nxt && nxt.width > 0 && nxt.height > 0);

    if (!hasNxt) {
      if (hasCur) targetCtx.drawImage(cur, 0, 0);
      return currentIdx;
    }

    const rawProgress = Math.min(1, Math.max(0, (perfNow - fadeStart) / CROSSFADE_MS));

    // Cleanly show OLD image before midpoint (0..0.50), then NEW image after midpoint (0.50..1.0)
    // while dense fog completely blankets the swap at 0.42..0.58!
    if (rawProgress < 0.5) {
      if (hasCur) {
        if (enableZoom) {
          const outT = easeInOutSine(rawProgress / 0.5);
          const outScale = 1 + 0.02 * outT;
          const dw = W * outScale;
          const dh = H * outScale;
          targetCtx.drawImage(cur, (W - dw) / 2, (H - dh) / 2, dw, dh);
        } else {
          targetCtx.drawImage(cur, 0, 0);
        }
      }
    } else {
      if (enableZoom) {
        const inT = easeInOutSine((rawProgress - 0.5) / 0.5);
        const inScale = 1.035 - 0.035 * inT;
        const dw = W * inScale;
        const dh = H * inScale;
        targetCtx.drawImage(nxt, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        targetCtx.drawImage(nxt, 0, 0);
      }
    }

    return rawProgress >= 1 ? nextIdx : currentIdx;
  }

  /* DENSE ROLLING FOG CURTAIN (appears thick -> blankets image -> parts & vanishes) */
  function drawFogTransition(targetCtx, fadeStart, perfNow, clouds) {
    const rawProgress = Math.min(1, Math.max(0, (perfNow - fadeStart) / CROSSFADE_MS));
    if (rawProgress <= 0 || rawProgress >= 1) return;

    // Density envelope:
    //   0.00 -> 0.40 : fog rolls in thick
    //   0.40 -> 0.60 : dense full-screen fog holds cleanly while image swaps underneath
    //   0.60 -> 1.00 : fog drifts apart & vanishes, revealing the new image
    let density = 1;
    if (rawProgress < 0.40) {
      density = easeInOutSine(rawProgress / 0.40);
    } else if (rawProgress > 0.60) {
      density = 1 - easeInOutSine((rawProgress - 0.60) / 0.40);
    }

    const maxDim = Math.max(W, H);

    targetCtx.save();

    // Base smoke bank (deep Gotham black matching --ink #06060a)
    const veilGrad = targetCtx.createRadialGradient(
      W * 0.5, H * 0.46, maxDim * 0.04,
      W * 0.5, H * 0.5,  maxDim * 0.78
    );
    veilGrad.addColorStop(0,    `rgba(14, 14, 18, ${0.96 * density})`);
    veilGrad.addColorStop(0.50, `rgba(8, 8, 12, ${0.98 * density})`);
    veilGrad.addColorStop(1,    `rgba(4, 4, 8, ${0.99 * density})`);
    targetCtx.fillStyle = veilGrad;
    targetCtx.fillRect(0, 0, W, H);

    // Thick billowing grey smoke clouds rolling in to center, swirling, then parting away
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      let cx;
      if (rawProgress < 0.5) {
        const t = easeInOutSine(rawProgress / 0.5);
        cx = (c.startX + (c.midX - c.startX) * t) * W;
      } else {
        const t = easeInOutSine((rawProgress - 0.5) / 0.5);
        cx = (c.midX + (c.endX - c.midX) * t) * W;
      }
      const cy = (c.yBase + c.driftY * rawProgress) * H;
      const size = maxDim * (c.scale0 + (c.scale1 - c.scale0) * Math.sin(rawProgress * Math.PI));

      targetCtx.globalAlpha = Math.min(0.65, density * c.opacity * 0.65);
      targetCtx.drawImage(c.sprite, cx - size / 2, cy - size / 2, size, size);
    }

    targetCtx.restore();
  }

  /* BUILD REVEAL MASK */
  // Reuses persistent offscreen canvas
  
  function buildRevealMask() {
    ctxMask.clearRect(0, 0, W, H);

    if (trail.length === 0) return offMask;

    const c = ctxMask;

    const now = Date.now();

    for (let i = 0; i < trail.length; i++) {
      const pt  = trail[i];
      const age = now - pt.t;

    
      const lifeFrac = 1 - (age / TRAIL_MAX_AGE);
      if (lifeFrac <= 0) continue;

      
      const posFrac = i / Math.max(1, trail.length - 1);

      // Radius tapers from head to tail
      const radius = TRAIL_MIN_RAD + (TRAIL_RADIUS - TRAIL_MIN_RAD) * posFrac * lifeFrac;
      const feather = TRAIL_FEATHER * posFrac * lifeFrac;
      const totalR  = radius + feather;

      // Alpha blends age + position so the tail fades out smoothly
      const alpha = Math.min(1, lifeFrac * (0.5 + 0.5 * posFrac)) * globalAlpha;

      const g = c.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, totalR);
      g.addColorStop(0,                `rgba(255,255,255,${alpha})`);
      g.addColorStop(radius / totalR,  `rgba(255,255,255,${alpha})`);
      g.addColorStop(1,                'rgba(255,255,255,0)');

      c.fillStyle = g;
      c.beginPath();
      c.arc(pt.x, pt.y, totalR, 0, Math.PI * 2);
      c.fill();
    }

    return offMask;
  }

  /* ─ EMBER GLOW*/
  // Warm orange glow ring drawn beneath the top image at the cursor head.
  function drawEmberGlow(x, y, alpha) {
    ctx.save();
    const r1 = TRAIL_RADIUS * 0.8;
    const r2 = TRAIL_RADIUS + TRAIL_FEATHER + 40;
    const g  = ctx.createRadialGradient(x, y, r1, x, y, r2);
    g.addColorStop(0,   `rgba(232,80,48,0)`);
    g.addColorStop(0.3, `rgba(232,80,48,${0.55 * alpha})`);
    g.addColorStop(0.7, `rgba(192,57,43,${0.22 * alpha})`);
    g.addColorStop(1,   'rgba(192,57,43,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* CUSTOM CURSOR  */
  // Replaces the hidden default cursor with a red reticle + crosshair.
  function drawCursor(x, y, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Outer ring
    ctx.beginPath();
    ctx.arc(x, y, TRAIL_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230,60,18,0.75)';
    ctx.lineWidth   = 1.2;
    ctx.stroke();

    // Centre dot
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(230,60,18,0.9)';
    ctx.fill();

    // Crosshair ticks
    const s = 10;
    ctx.strokeStyle = 'rgba(230,60,18,0.5)';
    ctx.lineWidth   = 0.8;
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();

    ctx.restore();
  }

  /*  MAIN RENDER  */
  function render() {
    if (W <= 0 || H <= 0) {
      resize();
      if (W <= 0 || H <= 0) return;
    }
    if (!isCacheReady(topCaches, currentTopIdx)) {
      rebuildAllCaches();
      if (!isCacheReady(topCaches, currentTopIdx)) return;
    }
    const now     = Date.now();
    const perfNow = performance.now();

    // Remove expired trail points
    trail = trail.filter(pt => now - pt.t < TRAIL_MAX_AGE);

    // Fade the whole trail when the cursor is idle 
    const idleTime = now - lastMoveTime;
    if (idleTime > 100) {
      globalAlpha = Math.max(0, globalAlpha - IDLE_FADE_SPEED);
    } else {
      globalAlpha = Math.min(1, globalAlpha + 0.12);
    }

    const botReady = isCacheReady(botCaches, currentBotIdx);

    ctx.clearRect(0, 0, W, H);

    // Layer 1 — bottom image (cinematic fog transition)
    if (botReady) {
      const wasBotFading = nextBotIdx !== currentBotIdx;
      currentBotIdx = drawLayerWithFade(ctx, botCaches, currentBotIdx, nextBotIdx, crossfadeStart, perfNow, true);
      if (wasBotFading) {
        drawFogTransition(ctx, crossfadeStart, perfNow, botFogClouds);
      }
      ctx.fillStyle = 'rgba(6,4,10,0.30)';
      ctx.fillRect(0, 0, W, H);
    }

    // Layer 2 — ember glow beneath the top image
    if (botReady && mouse && globalAlpha > 0.01) {
      drawEmberGlow(mouse.x, mouse.y, globalAlpha);
    }

    // Layer 3 — top image with snake trail erased out of it
    //   a) Draw top image onto reused offscreen canvas (swaps cleanly behind the fog midpoint)
    const wasTopFading = nextTopIdx !== currentTopIdx;
    ctxTop.globalCompositeOperation = 'source-over';
    currentTopIdx = drawLayerWithFade(ctxTop, topCaches, currentTopIdx, nextTopIdx, topFadeStart, perfNow, true);

    //   b) Only punch trail holes once bottom image is ready (never punch through to black)
    if (botReady && trail.length > 0 && globalAlpha > 0.01) {
      ctxMasked.globalCompositeOperation = 'source-over';
      ctxMasked.clearRect(0, 0, W, H);
      ctxMasked.drawImage(offTop, 0, 0);                         // start with full top image
      ctxMasked.globalCompositeOperation = 'destination-out';    // erase where mask is opaque
      ctxMasked.drawImage(buildRevealMask(), 0, 0);
      ctx.drawImage(offMasked, 0, 0);
    } else {
      ctx.drawImage(offTop, 0, 0);
    }

    // Layer 3.5 — full-screen rolling fog curtain over top image & cutout during swaps
    if (wasTopFading) {
      drawFogTransition(ctx, topFadeStart, perfNow, topFogClouds);
    }

    // Dramatic opening fog parting (runs once on page load/refresh: 1.8s)
    if (introFogStart > 0) {
      const introElapsed = perfNow - introFogStart;
      const introDuration = 1800;
      if (introElapsed < introDuration) {
        const fakeStart = perfNow - (0.55 + (introElapsed / introDuration) * 0.45) * CROSSFADE_MS;
        drawFogTransition(ctx, fakeStart, perfNow, introFogClouds);
      } else {
        introFogStart = 0;
      }
    }

    // Layer 4 — custom cursor reticle on top of everything
    if (mouse && globalAlpha > 0.01) {
      drawCursor(mouse.x, mouse.y, Math.min(1, globalAlpha * 1.5));
    }
  }

  /*  ANIMATION LOOP  */
  function loop() {
    render();
    rafId = requestAnimationFrame(loop);
  }

  /* ─ ADD TRAIL POINT */
  
  function addPoint(x, y) {
    const now  = Date.now();
    const last = trail[trail.length - 1];

    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      if (dx * dx + dy * dy < 16) return; 
    }

    trail.push({ x, y, t: now });
    if (trail.length > 250) trail.shift(); 

    lastMoveTime = now;
    mouse = { x, y };
  }

  /* INPUT EVENTS  */
  window.addEventListener('mousemove', e => {
    addPoint(e.clientX, e.clientY);
  });

  document.body.addEventListener('mouseleave', () => {
    mouse = null;
  });

  window.addEventListener('touchmove', e => {
    const t = e.touches[0];
    addPoint(t.clientX, t.clientY);
  }, { passive: true });

  window.addEventListener('touchend', () => {
    mouse = null;
  });

})();