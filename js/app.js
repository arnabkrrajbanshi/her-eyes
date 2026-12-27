/**
 * Her Eyes — Application Entry & Interaction Wiring
 * Connects URL personalization, theme switching, optical loupe, pan/zoom/pinch,
 * keyboard shortcuts, and the poetic reveal sequence to BouquetRenderer.
 */
(function () {
  'use strict';

  const { THEMES, THEME_ORDER, BouquetRenderer } = window.HerEyes;

  // Defaults
  const DEFAULTS = {
    to: 'For You',
    title: 'In every petal, always',
    phrase: 'I Love You',
    theme: 'stargazer'
  };

  // DOM references
  const canvas = document.getElementById('bouquetCanvas');
  const dedication = document.getElementById('dedication');
  const dedicationEyebrow = document.getElementById('dedicationEyebrow');
  const dedicationTitle = document.getElementById('dedicationTitle');
  const wordCountLabel = document.getElementById('wordCountLabel');
  const phraseLabel = document.getElementById('phraseLabel');
  const srSummary = document.getElementById('srSummary');
  const hint = document.getElementById('hint');
  const controls = document.getElementById('controls');

  const btnReplay = document.getElementById('btnReplay');
  const btnLoupe = document.getElementById('btnLoupe');
  const btnZoomReset = document.getElementById('btnZoomReset');
  const btnTheme = document.getElementById('btnTheme');
  const themeLabel = document.getElementById('themeLabel');
  const btnCustomize = document.getElementById('btnCustomize');

  const customizePanel = document.getElementById('customizePanel');
  const btnClosePanel = document.getElementById('btnClosePanel');
  const customizeForm = document.getElementById('customizeForm');
  const inputTo = document.getElementById('inputTo');
  const inputTitle = document.getElementById('inputTitle');
  const inputPhrase = document.getElementById('inputPhrase');
  const btnCopyLink = document.getElementById('btnCopyLink');
  const panelStatus = document.getElementById('panelStatus');

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');

  // Read initial state from URL params
  const params = new URLSearchParams(window.location.search);
  const state = {
    to: (params.get('to') || DEFAULTS.to).slice(0, 32),
    title: (params.get('title') || DEFAULTS.title).slice(0, 48),
    phrase: (params.get('phrase') || DEFAULTS.phrase).slice(0, 20),
    theme: THEMES[params.get('theme')] ? params.get('theme') : DEFAULTS.theme,
    loupe: false
  };

  let hintTimer = null;
  let revealTimer = null;

  function applyThemeMeta(themeObj) {
    document.documentElement.setAttribute('data-theme', themeObj.id);
    themeLabel.textContent = themeObj.label;
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', themeObj.metaColor);
    }
  }

  function applyDedicationText() {
    dedicationEyebrow.textContent = state.to || DEFAULTS.to;
    dedicationTitle.textContent = state.title || DEFAULTS.title;
    phraseLabel.textContent = `“${state.phrase || DEFAULTS.phrase}”`;
    document.title = `Her Eyes — ${state.to || DEFAULTS.to}`;
  }

  function showHintTemporarily() {
    hint.classList.add('visible');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      hint.classList.remove('visible');
    }, 6500);
  }

  function hideHint() {
    clearTimeout(hintTimer);
    hint.classList.remove('visible');
  }

  function revealChrome() {
    dedication.classList.add('visible');
    controls.classList.add('visible');
    showHintTemporarily();
  }

  function scheduleRevealDuringEntry() {
    clearTimeout(revealTimer);
    // Bring in the dedication & subtle bar smoothly as the hero lily finishes blooming
    revealTimer = setTimeout(() => {
      dedication.classList.add('visible');
      controls.classList.add('visible');
    }, 3400);
  }

  applyThemeMeta(THEMES[state.theme]);
  applyDedicationText();

  const renderer = new BouquetRenderer(canvas, {
    theme: THEMES[state.theme],
    phrase: state.phrase,
    onWordCount: (count, phrase) => {
      const formatted = count.toLocaleString();
      wordCountLabel.textContent = formatted;
      srSummary.textContent = `A blooming bouquet of stargazer lilies, buds, slender leaves, tissue wrap, and a satin bow crafted from ${formatted} tiny "${phrase}" phrases.`;
    },
    onEntryComplete: () => {
      revealChrome();
    },
    onZoomChange: (zoom) => {
      btnZoomReset.hidden = Math.abs(zoom - 1) < 0.06;
    }
  });

  // ------------------------------------------------------------------
  // Controls & Actions
  // ------------------------------------------------------------------
  function replayBouquet() {
    hideHint();
    dedication.classList.remove('visible');
    renderer.resetView();
    renderer.replay();
    scheduleRevealDuringEntry();
  }

  function toggleLoupe(force) {
    state.loupe = typeof force === 'boolean' ? force : !state.loupe;
    renderer.setLoupe(state.loupe);
    btnLoupe.setAttribute('aria-pressed', String(state.loupe));
    canvas.classList.toggle('loupe-active', state.loupe);
    hideHint();
  }

  function cycleTheme() {
    const idx = THEME_ORDER.indexOf(state.theme);
    const nextId = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    state.theme = nextId;
    const themeObj = THEMES[nextId];
    applyThemeMeta(themeObj);
    renderer.setTheme(themeObj);
    syncUrl(false);
  }

  function openCustomize() {
    inputTo.value = state.to;
    inputTitle.value = state.title;
    inputPhrase.value = state.phrase;
    panelStatus.textContent = '';
    customizePanel.hidden = false;
    btnCustomize.setAttribute('aria-expanded', 'true');
    inputTo.focus();
  }

  function closeCustomize() {
    customizePanel.hidden = true;
    btnCustomize.setAttribute('aria-expanded', 'false');
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = '';
    if (state.to && state.to !== DEFAULTS.to) url.searchParams.set('to', state.to);
    if (state.title && state.title !== DEFAULTS.title) url.searchParams.set('title', state.title);
    if (state.phrase && state.phrase !== DEFAULTS.phrase) url.searchParams.set('phrase', state.phrase);
    if (state.theme !== DEFAULTS.theme) url.searchParams.set('theme', state.theme);
    return url.toString();
  }

  function syncUrl(push) {
    try {
      const next = buildShareUrl();
      if (push) {
        window.history.pushState(null, '', next);
      } else {
        window.history.replaceState(null, '', next);
      }
    } catch (_) {
      // Ignore history restriction on file:// origins
    }
  }

  btnReplay.addEventListener('click', replayBouquet);
  btnLoupe.addEventListener('click', () => toggleLoupe());
  btnZoomReset.addEventListener('click', () => renderer.resetView());
  btnTheme.addEventListener('click', cycleTheme);

  btnCustomize.addEventListener('click', () => {
    if (customizePanel.hidden) openCustomize();
    else closeCustomize();
  });
  btnClosePanel.addEventListener('click', closeCustomize);

  customizeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state.to = inputTo.value.trim() || DEFAULTS.to;
    state.title = inputTitle.value.trim() || DEFAULTS.title;
    state.phrase = inputPhrase.value.trim() || DEFAULTS.phrase;
    applyDedicationText();
    syncUrl(false);
    closeCustomize();
    dedication.classList.remove('visible');
    renderer.resetView();
    renderer.setContent(THEMES[state.theme], state.phrase, true);
    scheduleRevealDuringEntry();
  });

  btnCopyLink.addEventListener('click', async () => {
    state.to = inputTo.value.trim() || DEFAULTS.to;
    state.title = inputTitle.value.trim() || DEFAULTS.title;
    state.phrase = inputPhrase.value.trim() || DEFAULTS.phrase;
    const shareUrl = buildShareUrl();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      panelStatus.textContent = 'Shareable link copied.';
    } catch (_) {
      panelStatus.textContent = 'Ready — copy the URL from your address bar.';
    }
  });

  // ------------------------------------------------------------------
  // Pointer, Wheel, Pinch & Keyboard Interactions
  // ------------------------------------------------------------------
  let isDragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let downTime = 0;
  const activePointers = new Map();
  let lastPinchDist = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (!customizePanel.hidden) closeCustomize();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    renderer.setPointer(e.clientX, e.clientY, true);

    if (activePointers.size === 1) {
      isDragging = true;
      dragMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      downTime = performance.now();
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    renderer.setPointer(e.clientX, e.clientY, true);

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      if (lastPinchDist && dist > 10) {
        renderer.zoomBy(dist / lastPinchDist, midX, midY);
        hideHint();
      }
      lastPinchDist = dist;
      dragMoved = true;
      return;
    }

    if (isDragging && !state.loupe) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(dx, dy) > 2.5) dragMoved = true;
      if (renderer.zoom > 1.01) {
        renderer.panBy(dx, dy);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  function releasePointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = null;

    if (isDragging) {
      const dt = performance.now() - downTime;
      if (!dragMoved && dt < 360) {
        renderer.handleTap(e.clientX, e.clientY);
        hideHint();
      }
      isDragging = false;
    }
  }

  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', () => {
    if (!isDragging) {
      renderer.setPointer(0, 0, false);
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    renderer.zoomBy(factor, e.clientX, e.clientY);
    hideHint();
  }, { passive: false });

  canvas.addEventListener('dblclick', () => {
    if (Math.abs(renderer.targetZoom - 1) > 0.15) {
      renderer.resetView();
    } else {
      renderer.zoomBy(2.1, renderer.pointerX || window.innerWidth / 2, renderer.pointerY || window.innerHeight / 2);
    }
    hideHint();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if (e.key === 'Escape') closeCustomize();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'r') replayBouquet();
    else if (k === 'l') toggleLoupe();
    else if (k === 't') cycleTheme();
    else if (k === '0') renderer.resetView();
    else if (k === 'escape') {
      if (!customizePanel.hidden) closeCustomize();
      else if (state.loupe) toggleLoupe(false);
    }
  });

  window.addEventListener('resize', () => {
    renderer.resize();
  });

  // ------------------------------------------------------------------
  // Start after serif font loads (or quick fallback timeout)
  // ------------------------------------------------------------------
  function boot() {
    renderer.setContent(THEMES[state.theme], state.phrase, true);
    renderer.start();
    scheduleRevealDuringEntry();
  }

  if (document.fonts && document.fonts.load) {
    const fontWait = Promise.allSettled([
      document.fonts.load("400 16px 'Cormorant Garamond'"),
      document.fonts.load("italic 500 16px 'Cormorant Garamond'"),
      document.fonts.load("600 16px 'Cormorant Garamond'")
    ]);
    const timeout = new Promise((resolve) => setTimeout(resolve, 1100));
    Promise.race([fontWait, timeout]).then(boot);
  } else {
    boot();
  }
})();
