/* IMAGES HERE */
const TOP_IMAGES = [            // Top layer (Batman mask)
  "/images/batman/batman-full-mask.png",
];
const BOTTOM_IMAGES = [         // Bottom layers (your portraits) — rotated every 1 minute
  "/images/mine/suit-red-tie-glasses.png",
  "/images/mine/suit-adjusting-tie.png",
  "/images/mine/noir-trenchcoat-cowl.png",
  "/images/mine/rain-trenchcoat-batpin.png",
  "/images/mine/armchair-turtleneck.png",
  "/images/mine/dark-knight-rooftop.png",
  "/images/mine/gotham-motorcycle-rider.png",
  "/images/mine/walking-bat-shadow.png",
  "/images/mine/stormy-sky-batsignal.png",
];
const ROTATE_INTERVAL_MS = 60 * 1000; // 1 minute
const CROSSFADE_MS       = 1600;      // smooth cinematic crossfade duration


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

  const startBotIdx    = drawNextBot();
  let currentBotIdx    = startBotIdx;
  let nextBotIdx       = startBotIdx;
  let crossfadeStart   = 0;

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  }

  function preloadImage(src, onFirstReady) {
    const img = new Image();
    img.decoding = 'async';
    img.dataset.decoded = '0';
    img.onload = () => {
      const markReady = () => {
        img.dataset.decoded = '1';
        if (onFirstReady) onFirstReady();
      };
      if (typeof img.decode === 'function') {
        img.decode().then(markReady).catch(markReady);
      } else {
        markReady();
      }
    };
    img.onerror = () => console.error('Could not load image: ' + src);
    img.src = src;
    return img;
  }

  const topImages = TOP_IMAGES.map((src, idx) =>
    preloadImage(src, () => {
      if (!topLoaded && idx === startTopIdx) {
        topLoaded = true;
        tryStart();
      }
    })
  );

  const botImages = BOTTOM_IMAGES.map((src, idx) =>
    preloadImage(src, () => {
      if (!botLoaded && idx === startBotIdx) {
        botLoaded = true;
        tryStart();
      }
    })
  );

  function isReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0 && img.dataset.decoded === '1');
  }

  function scheduleRotation() {
    if (topImages.length < 2 && botImages.length < 2) return;
    setInterval(() => {
      const now = performance.now();
      if (topImages.length >= 2 && nextTopIdx === currentTopIdx) {
        const candidateTop = drawNextTop(idx => isReady(topImages[idx]));
        if (candidateTop >= 0 && candidateTop !== currentTopIdx) {
          nextTopIdx = candidateTop;
          topFadeStart = now;
        }
      }
      if (botImages.length >= 2 && nextBotIdx === currentBotIdx) {
        const candidateBot = drawNextBot(idx => isReady(botImages[idx]));
        if (candidateBot >= 0 && candidateBot !== currentBotIdx) {
          nextBotIdx = candidateBot;
          crossfadeStart = now;
        }
      }
    }, ROTATE_INTERVAL_MS);
  }

  function tryStart() {
    if (!started && topLoaded && botLoaded) {
      started = true;
      resize();
      scheduleRotation();
      loop();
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
    }
  }
  window.addEventListener('resize', () => {
    resize();
    if (!started) return;
    cancelAnimationFrame(rafId);
    loop();
  });

  /* COVER-FIT  */
  
  function drawCover(c, img, alignY = 0.5) {
    if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0 || W <= 0 || H <= 0) {
      return;
    }
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = W / H;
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

    c.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  }

  /* SMOOTH CROSSFADE HELPER */
  function drawLayerWithFade(targetCtx, images, currentIdx, nextIdx, fadeStart, perfNow) {
    drawCover(targetCtx, images[currentIdx], 0.5);
    if (nextIdx === currentIdx) return currentIdx;

    const rawProgress = Math.min(1, Math.max(0, (perfNow - fadeStart) / CROSSFADE_MS));
    const eased = easeInOutSine(rawProgress);

    targetCtx.save();
    targetCtx.globalAlpha = eased;
    drawCover(targetCtx, images[nextIdx], 0.5);
    targetCtx.restore();

    return rawProgress >= 1 ? nextIdx : currentIdx;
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

    ctx.clearRect(0, 0, W, H);

    // Layer 1 — bottom image (smooth eased crossfade)
    currentBotIdx = drawLayerWithFade(ctx, botImages, currentBotIdx, nextBotIdx, crossfadeStart, perfNow);
    ctx.fillStyle = 'rgba(6,4,10,0.30)';
    ctx.fillRect(0, 0, W, H);

    // Layer 2 — ember glow beneath the top image
    if (mouse && globalAlpha > 0.01) {
      drawEmberGlow(mouse.x, mouse.y, globalAlpha);
    }

    // Layer 3 — top image with snake trail erased out of it
    //   a) Draw top image onto reused offscreen canvas (smooth eased crossfade)
    ctxTop.globalCompositeOperation = 'source-over';
    ctxTop.clearRect(0, 0, W, H);
    currentTopIdx = drawLayerWithFade(ctxTop, topImages, currentTopIdx, nextTopIdx, topFadeStart, perfNow);

    //   b) Apply the snake mask using destination-out (punches holes in the top image)
    ctxMasked.globalCompositeOperation = 'source-over';
    ctxMasked.clearRect(0, 0, W, H);
    ctxMasked.drawImage(offTop, 0, 0);                         // start with full top image
    ctxMasked.globalCompositeOperation = 'destination-out';    // erase where mask is opaque
    ctxMasked.drawImage(buildRevealMask(), 0, 0);

    ctx.drawImage(offMasked, 0, 0);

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