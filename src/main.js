import {
  BOTTOM_IMAGES,
  resolveAssetUrl,
  ROTATION_CONFIG,
  TOP_IMAGES,
  TRAIL_CONFIG,
} from './config/media.js';
import {
  brightnessToOverlayAlpha,
  easeInOutSine,
  getFadeToBlackAlpha,
} from './utils/easing.js';
import { createShuffleDeck } from './utils/shuffleDeck.js';

function initHeroCanvas() {
  const canvas = document.getElementById('heroCanvas');
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let W = 0;
  let H = 0;
  let rafId = 0;
  let trail = [];
  let mouse = null;
  let lastMoveTime = 0;
  let globalAlpha = 1;

  let topLoaded = false;
  let botLoaded = false;
  let started = false;

  const drawNextTop = createShuffleDeck(ROTATION_CONFIG.topDeckKey, TOP_IMAGES.length);
  const drawNextBot = createShuffleDeck(ROTATION_CONFIG.bottomDeckKey, BOTTOM_IMAGES.length);

  const startTopIdx = drawNextTop();
  let currentTopIdx = startTopIdx;
  let nextTopIdx = startTopIdx;
  let topFadeStart = 0;
  let introFadeStart = 0;

  const startBotIdx = drawNextBot();
  let currentBotIdx = startBotIdx;
  let nextBotIdx = startBotIdx;
  let crossfadeStart = 0;

  /* Viewport-sized cached canvases (avoids per-frame decode/resampling stalls) */
  const topImages = new Array(TOP_IMAGES.length).fill(null);
  const botImages = new Array(BOTTOM_IMAGES.length).fill(null);
  const topCaches = new Array(TOP_IMAGES.length).fill(null);
  const botCaches = new Array(BOTTOM_IMAGES.length).fill(null);
  let cachesW = 0;
  let cachesH = 0;
  let bgPreloadStarted = false;

  function drawCoverToSize(targetCtx, img, targetW, targetH, alignY = 0.5) {
    if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0 || targetW <= 0 || targetH <= 0) {
      return;
    }

    const imageRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = targetW / targetH;
    let sw;
    let sh;
    let sx;
    let sy;

    if (imageRatio > canvasRatio) {
      sh = img.naturalHeight;
      sw = sh * canvasRatio;
      sx = (img.naturalWidth - sw) / 2;
      sy = 0;
    } else {
      sw = img.naturalWidth;
      sh = sw / canvasRatio;
      sx = 0;
      sy = (img.naturalHeight - sh) * alignY;
    }

    targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  }

  function bakeCache(img, targetW, targetH, fillBg) {
    if (!img || !img.complete || img.naturalWidth === 0 || targetW <= 0 || targetH <= 0) {
      return null;
    }
    const off = document.createElement('canvas');
    off.width = targetW;
    off.height = targetH;
    const offCtx = off.getContext('2d');
    if (!offCtx) return null;

    if (fillBg) {
      offCtx.fillStyle = fillBg;
      offCtx.fillRect(0, 0, targetW, targetH);
    }
    drawCoverToSize(offCtx, img, targetW, targetH, 0.5);
    return off;
  }

  function isDecoded(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0 && img.dataset.decoded === '1');
  }

  function isCacheReady(caches, idx) {
    return Boolean(caches[idx] && caches[idx].width > 0 && caches[idx].height > 0);
  }

  function rebuildAllCaches() {
    if (W <= 0 || H <= 0) return;
    if (cachesW === W && cachesH === H) return;

    cachesW = W;
    cachesH = H;
    for (let i = 0; i < topImages.length; i++) {
      if (isDecoded(topImages[i])) {
        topCaches[i] = bakeCache(topImages[i], W, H, ROTATION_CONFIG.blackColor);
      }
    }
    for (let i = 0; i < botImages.length; i++) {
      if (isDecoded(botImages[i])) {
        botCaches[i] = bakeCache(botImages[i], W, H, null);
      }
    }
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

    const resolvedSrc = resolveAssetUrl(src);
    img.onerror = () => console.error(`Could not load image: ${resolvedSrc}`);
    img.src = resolvedSrc;
    list[idx] = img;
    return img;
  }

  function startBackgroundPreload() {
    if (bgPreloadStarted) return;
    bgPreloadStarted = true;

    const schedule = window.requestIdleCallback
      ? (fn) => window.requestIdleCallback(fn, { timeout: 1500 })
      : (fn) => setTimeout(fn, 250);

    schedule(() => {
      TOP_IMAGES.forEach((src, idx) => {
        if (idx !== startTopIdx) {
          loadSingleImage(topImages, topCaches, idx, src, ROTATION_CONFIG.blackColor, false);
        }
      });
      BOTTOM_IMAGES.forEach((src, idx) => {
        if (idx !== startBotIdx) {
          loadSingleImage(botImages, botCaches, idx, src, null, false);
        }
      });
    });
  }

  /* Reusable offscreen canvases (prevents GC hitches during active fades) */
  const offTop = document.createElement('canvas');
  const ctxTop = offTop.getContext('2d');
  const offMasked = document.createElement('canvas');
  const ctxMasked = offMasked.getContext('2d');
  const offMask = document.createElement('canvas');
  const ctxMask = offMask.getContext('2d');

  function syncOffscreenSize(w, h) {
    if (offTop.width !== w || offTop.height !== h) {
      offTop.width = offMasked.width = offMask.width = w;
      offTop.height = offMasked.height = offMask.height = h;
    }
  }

  function resize() {
    const nextW = window.innerWidth || canvas.clientWidth || document.documentElement.clientWidth || 0;
    const nextH = window.innerHeight || canvas.clientHeight || document.documentElement.clientHeight || 0;
    W = canvas.width = nextW;
    H = canvas.height = nextH;

    if (W > 0 && H > 0) {
      syncOffscreenSize(W, H);
      rebuildAllCaches();
    }
  }

  function triggerTopTransition() {
    const now = performance.now();
    if (TOP_IMAGES.length >= 2 && nextTopIdx === currentTopIdx) {
      const candidateTop = drawNextTop((idx) => isCacheReady(topCaches, idx));
      if (candidateTop >= 0 && candidateTop !== currentTopIdx) {
        nextTopIdx = candidateTop;
        topFadeStart = now;
      }
    }
  }

  function triggerBotTransition() {
    const now = performance.now();
    if (BOTTOM_IMAGES.length >= 2 && nextBotIdx === currentBotIdx) {
      const candidateBot = drawNextBot((idx) => isCacheReady(botCaches, idx));
      if (candidateBot >= 0 && candidateBot !== currentBotIdx) {
        nextBotIdx = candidateBot;
        crossfadeStart = now;
      }
    }
  }

  function triggerBothTransitions() {
    triggerTopTransition();
    triggerBotTransition();
  }

  function drawLayerWithFade(targetCtx, caches, currentIdx, nextIdx, fadeStart, perfNow) {
    const cur = caches[currentIdx];
    const hasCur = Boolean(cur && cur.width > 0 && cur.height > 0);
    const nxt = nextIdx !== currentIdx ? caches[nextIdx] : null;
    const hasNxt = Boolean(nxt && nxt.width > 0 && nxt.height > 0);

    if (!hasNxt) {
      if (hasCur) targetCtx.drawImage(cur, 0, 0);
      return currentIdx;
    }

    const rawProgress = Math.min(1, Math.max(0, (perfNow - fadeStart) / ROTATION_CONFIG.crossfadeMs));

    // Swap cleanly at midpoint while the screen is completely black
    if (rawProgress < 0.5) {
      if (hasCur) targetCtx.drawImage(cur, 0, 0);
    } else {
      targetCtx.drawImage(nxt, 0, 0);
    }

    return rawProgress >= 1 ? nextIdx : currentIdx;
  }

  function drawFadeToBlack(targetCtx, fadeStart, perfNow) {
    const rawProgress = Math.min(1, Math.max(0, (perfNow - fadeStart) / ROTATION_CONFIG.crossfadeMs));
    const alpha = getFadeToBlackAlpha(rawProgress);
    if (alpha <= 0) return;

    targetCtx.save();
    targetCtx.fillStyle = `rgba(${ROTATION_CONFIG.blackRgb}, ${alpha})`;
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }

  function buildRevealMask() {
    ctxMask.clearRect(0, 0, W, H);
    if (trail.length === 0) return offMask;

    const now = Date.now();
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const age = now - pt.t;
      const lifeFrac = 1 - (age / TRAIL_CONFIG.maxAgeMs);
      if (lifeFrac <= 0) continue;

      const posFrac = i / Math.max(1, trail.length - 1);
      const radius = TRAIL_CONFIG.tailMinRadius
        + (TRAIL_CONFIG.headRadius - TRAIL_CONFIG.tailMinRadius) * posFrac * lifeFrac;
      const feather = TRAIL_CONFIG.feather * posFrac * lifeFrac;
      const totalR = radius + feather;
      const alpha = Math.min(1, lifeFrac * (0.5 + 0.5 * posFrac)) * globalAlpha;

      const gradient = ctxMask.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, totalR);
      gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
      gradient.addColorStop(radius / totalR, `rgba(255,255,255,${alpha})`);
      gradient.addColorStop(1, 'rgba(255,255,255,0)');

      ctxMask.fillStyle = gradient;
      ctxMask.beginPath();
      ctxMask.arc(pt.x, pt.y, totalR, 0, Math.PI * 2);
      ctxMask.fill();
    }

    return offMask;
  }

  function drawEmberGlow(x, y, alpha) {
    ctx.save();
    const r1 = TRAIL_CONFIG.headRadius * 0.8;
    const r2 = TRAIL_CONFIG.headRadius + TRAIL_CONFIG.feather + 40;
    const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2);
    gradient.addColorStop(0, 'rgba(232,80,48,0)');
    gradient.addColorStop(0.3, `rgba(232,80,48,${0.55 * alpha})`);
    gradient.addColorStop(0.7, `rgba(192,57,43,${0.22 * alpha})`);
    gradient.addColorStop(1, 'rgba(192,57,43,0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCursor(x, y, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.beginPath();
    ctx.arc(x, y, TRAIL_CONFIG.headRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230,60,18,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(230,60,18,0.9)';
    ctx.fill();

    const s = 10;
    ctx.strokeStyle = 'rgba(230,60,18,0.5)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();

    ctx.restore();
  }

  function render() {
    if (W <= 0 || H <= 0) {
      resize();
      if (W <= 0 || H <= 0) return;
    }
    if (!isCacheReady(topCaches, currentTopIdx)) {
      rebuildAllCaches();
      if (!isCacheReady(topCaches, currentTopIdx)) return;
    }

    const now = Date.now();
    const perfNow = performance.now();

    trail = trail.filter((pt) => now - pt.t < TRAIL_CONFIG.maxAgeMs);

    const idleTime = now - lastMoveTime;
    if (idleTime > TRAIL_CONFIG.idleDelayMs) {
      globalAlpha = Math.max(0, globalAlpha - TRAIL_CONFIG.idleFadeSpeed);
    } else {
      globalAlpha = Math.min(1, globalAlpha + TRAIL_CONFIG.activeFadeInSpeed);
    }

    const botReady = isCacheReady(botCaches, currentBotIdx);
    ctx.clearRect(0, 0, W, H);

    // Layer 1: bottom reveal image
    if (botReady) {
      const wasBotFading = nextBotIdx !== currentBotIdx;
      currentBotIdx = drawLayerWithFade(ctx, botCaches, currentBotIdx, nextBotIdx, crossfadeStart, perfNow);
      if (wasBotFading) {
        drawFadeToBlack(ctx, crossfadeStart, perfNow);
      }
      ctx.fillStyle = 'rgba(6,4,10,0.30)';
      ctx.fillRect(0, 0, W, H);
    }

    // Layer 2: ember glow beneath the top cutout
    if (botReady && mouse && globalAlpha > 0.01) {
      drawEmberGlow(mouse.x, mouse.y, globalAlpha);
    }

    // Layer 3: top masked image with destination-out snake trail
    const wasTopFading = nextTopIdx !== currentTopIdx;
    ctxTop.globalCompositeOperation = 'source-over';
    currentTopIdx = drawLayerWithFade(ctxTop, topCaches, currentTopIdx, nextTopIdx, topFadeStart, perfNow);

    if (botReady && trail.length > 0 && globalAlpha > 0.01) {
      ctxMasked.globalCompositeOperation = 'source-over';
      ctxMasked.clearRect(0, 0, W, H);
      ctxMasked.drawImage(offTop, 0, 0);
      ctxMasked.globalCompositeOperation = 'destination-out';
      ctxMasked.drawImage(buildRevealMask(), 0, 0);
      ctx.drawImage(offMasked, 0, 0);
    } else {
      ctx.drawImage(offTop, 0, 0);
    }

    // Layer 3.5: full-screen slow fade to black during transitions
    if (wasTopFading) {
      drawFadeToBlack(ctx, topFadeStart, perfNow);
    }

    // Opening fade-in from black on page load/refresh
    if (introFadeStart > 0) {
      const introElapsed = perfNow - introFadeStart;
      if (introElapsed < ROTATION_CONFIG.introDurationMs) {
        const brightness = easeInOutSine(introElapsed / ROTATION_CONFIG.introDurationMs);
        const alpha = brightnessToOverlayAlpha(brightness);
        ctx.save();
        ctx.fillStyle = `rgba(${ROTATION_CONFIG.blackRgb}, ${alpha})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      } else {
        introFadeStart = 0;
      }
    }

    // Layer 4: custom reticle cursor
    if (mouse && globalAlpha > 0.01) {
      drawCursor(mouse.x, mouse.y, Math.min(1, globalAlpha * 1.5));
    }
  }

  function loop() {
    render();
    rafId = requestAnimationFrame(loop);
  }

  function addPoint(x, y) {
    const now = Date.now();
    const last = trail[trail.length - 1];
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      if (dx * dx + dy * dy < TRAIL_CONFIG.minPointDistanceSq) return;
    }

    trail.push({ x, y, t: now });
    if (trail.length > TRAIL_CONFIG.maxPoints) trail.shift();

    lastMoveTime = now;
    mouse = { x, y };
  }

  function scheduleRotation() {
    if (TOP_IMAGES.length < 2 && BOTTOM_IMAGES.length < 2) return;
    setInterval(triggerBothTransitions, ROTATION_CONFIG.intervalMs);
  }

  function tryStart() {
    if (!started && topLoaded) {
      started = true;
      resize();
      rebuildAllCaches();
      introFadeStart = performance.now();
      scheduleRotation();
      loop();
      startBackgroundPreload();
    } else if (started && botLoaded) {
      rebuildAllCaches();
    }
  }

  /* Bind UI and input listeners */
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

  window.addEventListener('resize', () => {
    resize();
    if (!started) return;
    cancelAnimationFrame(rafId);
    loop();
  });

  window.addEventListener('mousemove', (e) => addPoint(e.clientX, e.clientY));
  document.body.addEventListener('mouseleave', () => { mouse = null; });
  function isInteractiveTarget(target) {
    return target instanceof Element && Boolean(target.closest('a, button'));
  }

  let touchStartedOnInteractive = false;

  window.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchStartedOnInteractive = isInteractiveTarget(e.target);
      if (!touchStartedOnInteractive) {
        const touch = e.touches[0];
        addPoint(touch.clientX, touch.clientY);
      }
    } else {
      touchStartedOnInteractive = false;
      mouse = null;
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    // 1 finger: unmask the reveal layer without scrolling the page
    if (e.touches.length === 1 && !touchStartedOnInteractive) {
      if (e.cancelable) e.preventDefault();
      const touch = e.touches[0];
      addPoint(touch.clientX, touch.clientY);
    } else if (e.touches.length >= 2) {
      // 2+ fingers: allow native browser scrolling
      mouse = null;
    }
  }, { passive: false });

  window.addEventListener('touchend', (e) => {
    if (e.touches.length === 0) {
      touchStartedOnInteractive = false;
      mouse = null;
    }
  });

  window.addEventListener('touchcancel', () => {
    touchStartedOnInteractive = false;
    mouse = null;
  });

  /* Prioritize active top and bottom images first for fast initial paint */
  loadSingleImage(topImages, topCaches, startTopIdx, TOP_IMAGES[startTopIdx], ROTATION_CONFIG.blackColor, true, () => {
    topLoaded = true;
    tryStart();
  });
  loadSingleImage(botImages, botCaches, startBotIdx, BOTTOM_IMAGES[startBotIdx], null, true, () => {
    botLoaded = true;
    tryStart();
  });
}

initHeroCanvas();
