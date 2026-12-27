/**
 * Her Eyes — High-DPI Typographic Canvas Renderer
 * Handles:
 *  - Choreographed swirling entry animation across 4,000+ "I Love You" particles
 *  - Ultra-crisp per-group offscreen caches for buttery 60–120fps living wind sway
 *  - Seamless native vector rendering when zoomed in or inside the optical loupe
 *  - Subtle 3D cursor parallax, ambient pollen dust & floating micro-whispers
 *  - Tap/click bloom ripples with rising whisper bursts
 *  - Smooth wheel/pinch zoom & drag pan
 */
(function (global) {
  'use strict';

  const FONT_FAMILY = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutQuint(t) {
    const u = 1 - t;
    return 1 - u * u * u * u * u;
  }

  function easeOutCubic(t) {
    const u = 1 - t;
    return 1 - u * u * u;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class BouquetRenderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.onEntryComplete = options.onEntryComplete || null;
      this.onZoomChange = options.onZoomChange || null;
      this.onWordCount = options.onWordCount || null;

      this.theme = options.theme;
      this.phrase = options.phrase || 'I Love You';
      this.bouquet = null;

      // Viewport & DPI
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.baseScale = 1;
      this.baseOffsetX = 0;
      this.baseOffsetY = 0;

      // Interactive camera (zoom & pan relative to fit)
      this.zoom = 1;
      this.targetZoom = 1;
      this.panX = 0;
      this.panY = 0;
      this.targetPanX = 0;
      this.targetPanY = 0;

      // Pointer & parallax
      this.pointerX = 0;
      this.pointerY = 0;
      this.pointerActive = false;
      this.parallaxX = 0;
      this.parallaxY = 0;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;

      // Loupe state
      this.loupeEnabled = false;
      this.loupeRadius = 96;
      this.loupeMag = 2.75;

      // Animation clocks
      this.rafId = null;
      this.lastTime = 0;
      this.elapsed = 0;
      this.entryTime = 0;
      this.entryFinished = false;
      this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Offscreen per-group caches
      this.groupCaches = new Map();
      this.cachesReady = false;
      this.cacheScale = 2;

      // Ambient motes, floating whispers, and click ripples
      this.motes = [];
      this.burstWhispers = [];
      this.ripples = [];

      // Font buckets for fast entry animation rendering
      this.entryBuckets = [];

      this._initMotes();
      this.resize();
    }

    _initMotes() {
      this.motes = [];
      for (let i = 0; i < 48; i++) {
        this.motes.push({
          x: (Math.random() - 0.5) * 900,
          y: (Math.random() - 0.5) * 920,
          r: 0.9 + Math.random() * 2.1,
          vy: -(8 + Math.random() * 14),
          vx: (Math.random() - 0.5) * 6,
          phase: Math.random() * Math.PI * 2,
          colorIdx: i % 3,
          isText: i % 6 === 0
        });
      }
    }

    setContent(theme, phrase, replayEntry = true) {
      this.theme = theme;
      this.phrase = (phrase || 'I Love You').trim() || 'I Love You';
      this.bouquet = global.HerEyes.generateBouquet(this.theme, this.phrase);
      this._buildEntryBuckets();
      this._clearGroupCaches();
      this.cachesReady = false;
      this._buildGroupCaches();

      if (this.onWordCount) {
        this.onWordCount(this.bouquet.particles.length, this.bouquet.phrase);
      }

      if (replayEntry) {
        this.replay();
      } else {
        this.entryTime = this.bouquet.entryTotalTime + 0.5;
        this.entryFinished = true;
      }
    }

    setTheme(theme) {
      this.theme = theme;
      this.bouquet = global.HerEyes.generateBouquet(this.theme, this.phrase);
      this._buildEntryBuckets();
      this._clearGroupCaches();
      this.cachesReady = false;
      this._buildGroupCaches();
      if (this.onWordCount) {
        this.onWordCount(this.bouquet.particles.length, this.bouquet.phrase);
      }
    }

    replay() {
      this.burstWhispers = [];
      this.ripples = [];
      if (this.reducedMotion) {
        this.entryTime = this.bouquet ? this.bouquet.entryTotalTime + 0.5 : 10;
        this.entryFinished = true;
        if (this.onEntryComplete) this.onEntryComplete();
      } else {
        this.entryTime = 0;
        this.entryFinished = false;
      }
    }

    setLoupe(enabled) {
      this.loupeEnabled = !!enabled;
    }

    resetView() {
      this.targetZoom = 1;
      this.targetPanX = 0;
      this.targetPanY = 0;
      if (this.onZoomChange) this.onZoomChange(1);
    }

    zoomBy(factor, screenX, screenY) {
      const oldZoom = this.targetZoom;
      const newZoom = clamp(oldZoom * factor, 0.72, 4.4);
      if (Math.abs(newZoom - oldZoom) < 0.001) return;

      // Zoom anchored to cursor position
      const cx = screenX - this.baseOffsetX;
      const cy = screenY - this.baseOffsetY;
      const ratio = newZoom / oldZoom;
      this.targetPanX = cx - (cx - this.targetPanX) * ratio;
      this.targetPanY = cy - (cy - this.targetPanY) * ratio;
      this.targetZoom = newZoom;
      this._clampPan();
      if (this.onZoomChange) this.onZoomChange(newZoom);
    }

    panBy(dx, dy) {
      this.targetPanX += dx;
      this.targetPanY += dy;
      this._clampPan();
    }

    _clampPan() {
      const maxX = Math.max(120, this.width * 0.42 * this.targetZoom);
      const maxY = Math.max(120, this.height * 0.42 * this.targetZoom);
      this.targetPanX = clamp(this.targetPanX, -maxX, maxX);
      this.targetPanY = clamp(this.targetPanY, -maxY, maxY);
    }

    setPointer(x, y, active = true) {
      this.pointerX = x;
      this.pointerY = y;
      this.pointerActive = active;
      if (active && this.width > 0 && this.height > 0) {
        this.targetParallaxX = ((x / this.width) - 0.5) * 2;
        this.targetParallaxY = ((y / this.height) - 0.5) * 2;
      } else {
        this.targetParallaxX = 0;
        this.targetParallaxY = 0;
      }
    }

    /** Trigger a gentle ripple & floating whisper burst if the user taps a lily */
    handleTap(screenX, screenY) {
      if (!this.bouquet) return;
      const world = this._screenToWorld(screenX, screenY);

      let hit = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.bouquet.bloomsMeta.length; i++) {
        const b = this.bouquet.bloomsMeta[i];
        const dx = world.x - b.x;
        const dy = world.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < b.radius && d < bestDist) {
          bestDist = d;
          hit = b;
        }
      }

      const ox = hit ? hit.x : world.x;
      const oy = hit ? hit.y : world.y;
      const rMax = hit ? hit.radius * 1.38 : 90;

      this.ripples.push({
        x: ox,
        y: oy,
        age: 0,
        duration: 1.5,
        maxRadius: rMax
      });

      // Spawn a handful of rising "I Love You" whispers
      const count = hit ? 11 : 6;
      for (let i = 0; i < count; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
        const spd = 22 + Math.random() * 44;
        this.burstWhispers.push({
          x: ox + (Math.random() - 0.5) * (hit ? 46 : 20),
          y: oy + (Math.random() - 0.5) * (hit ? 38 : 20),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 16,
          angle: (Math.random() - 0.5) * 0.45,
          size: 7 + Math.random() * 3.5,
          age: 0,
          duration: 2.1 + Math.random() * 1.2,
          color: this.theme.dust[i % this.theme.dust.length]
        });
      }
    }

    _screenToWorld(sx, sy) {
      const s = this.baseScale * this.zoom;
      const ox = this.baseOffsetX + this.panX;
      const oy = this.baseOffsetY + this.panY;
      return {
        x: (sx - ox) / s,
        y: (sy - oy) / s
      };
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, rect.width || window.innerWidth);
      this.height = Math.max(1, rect.height || window.innerHeight);
      this.dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);

      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);

      // Fit bouquet gracefully with editorial breathing room & clear margin above bottom controls
      const isNarrow = this.width < 640;
      const fitW = this.width * (isNarrow ? 0.92 : 0.78);
      const fitH = this.height * (isNarrow ? 0.72 : 0.78);
      this.baseScale = Math.min(fitW / 760, fitH / 890);

      // Nudge bouquet slightly right on wide desktop to balance the top-left dedication
      const desktopBalance = this.width > 920 ? Math.min(44, this.width * 0.03) : 0;
      this.baseOffsetX = this.width * 0.5 + desktopBalance;
      this.baseOffsetY = this.height * (isNarrow ? 0.44 : 0.455);

      // Adapt loupe radius nicely on mobile vs desktop
      this.loupeRadius = isNarrow ? 74 : 102;

      const desiredCacheScale = clamp(this.dpr * this.baseScale * 1.45, 2.0, 3.0);
      if (this.bouquet && Math.abs(desiredCacheScale - this.cacheScale) > 0.28) {
        this.cacheScale = desiredCacheScale;
        this._clearGroupCaches();
        this._buildGroupCaches();
      } else {
        this.cacheScale = desiredCacheScale;
      }
    }

    /** Bucket particles by compact font key so entry animation stays silky smooth */
    _buildEntryBuckets() {
      const map = new Map();
      const particles = this.bouquet.particles;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const qSize = Math.round(p.size * 2) / 2; // 0.5px quantization
        const key = `${p.italic ? 'i' : 'n'}_${p.weight}_${qSize}`;
        let list = map.get(key);
        if (!list) {
          list = { font: `${p.italic ? 'italic ' : ''}${p.weight} ${qSize}px ${FONT_FAMILY}`, items: [] };
          map.set(key, list);
        }
        list.items.push(p);
      }
      this.entryBuckets = Array.from(map.values());
    }

    _clearGroupCaches() {
      this.groupCaches.clear();
    }

    /** Render ultra-crisp vector text once per sway group into offscreen canvases */
    _buildGroupCaches() {
      if (!this.bouquet) return;
      const cs = this.cacheScale;

      // Group washes by groupId for fast lookup
      const washByGroup = new Map();
      this.bouquet.washes.forEach((w) => {
        if (!washByGroup.has(w.groupId)) washByGroup.set(w.groupId, []);
        washByGroup.get(w.groupId).push(w);
      });

      this.bouquet.groups.forEach((g) => {
        const list = this.bouquet.groupParticles.get(g.id);
        if (!list || list.length === 0 || !g.bounds) return;

        // Expand slightly for glow washes
        const pad = g.id.startsWith('lily-') || g.id === 'wrap-back' ? 56 : 16;
        const ox = g.bounds.minX - pad;
        const oy = g.bounds.minY - pad;
        const lw = g.bounds.width + pad * 2;
        const lh = g.bounds.height + pad * 2;

        const off = document.createElement('canvas');
        off.width = Math.max(1, Math.ceil(lw * cs));
        off.height = Math.max(1, Math.ceil(lh * cs));
        const octx = off.getContext('2d');
        octx.scale(cs, cs);
        octx.translate(-ox, -oy);
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';

        // 1. Subtle volumetric silk glow washes behind the group's typography
        const ws = washByGroup.get(g.id);
        if (ws) {
          this._drawWashes(octx, ws, 1);
        }

        // 2. Razor-sharp vector typography for every "I Love You" in this group
        let lastFont = '';
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const fontStr = `${p.italic ? 'italic ' : ''}${p.weight} ${p.size.toFixed(1)}px ${FONT_FAMILY}`;
          if (fontStr !== lastFont) {
            octx.font = fontStr;
            lastFont = fontStr;
          }
          octx.fillStyle = p.color;
          octx.save();
          octx.translate(p.x, p.y);
          octx.rotate(p.angle);
          octx.fillText(p.text, 0, 0);
          octx.restore();
        }

        this.groupCaches.set(g.id, { canvas: off, ox, oy, lw, lh });
      });

      this.cachesReady = true;
    }

    _drawWashes(ctx, washes, alphaScale) {
      for (let i = 0; i < washes.length; i++) {
        const w = washes[i];
        ctx.save();
        ctx.globalAlpha = alphaScale;
        if (w.kind === 'bloom-glow' || w.kind === 'wrap-cone') {
          const grad = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, Math.max(w.rx, w.ry));
          grad.addColorStop(0, w.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(w.x, w.y, w.rx, w.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (w.kind === 'bud-glow') {
          ctx.translate(w.x, w.y);
          ctx.rotate(w.angle || 0);
          const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, w.ry);
          grad.addColorStop(0, w.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(0, 0, w.rx, w.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (w.kind === 'petal-poly' && w.points && w.points.length > 2) {
          ctx.fillStyle = w.color;
          ctx.beginPath();
          ctx.moveTo(w.points[0].x, w.points[0].y);
          for (let k = 1; k < w.points.length; k++) {
            ctx.lineTo(w.points[k].x, w.points[k].y);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    /** Compute gentle harmonic sway rotation for a group at time t */
    _groupSway(g, t) {
      if (this.reducedMotion) return 0;
      const ramp = this.entryFinished
        ? 1
        : clamp((this.entryTime - (this.bouquet.entryTotalTime - 1.2)) / 1.4, 0, 1);
      return (
        Math.sin(t * g.swayFreq + g.swayPhase) * g.swayAmp * ramp +
        Math.sin(t * g.swayFreq * 0.43 + g.swayPhase * 1.7) * g.swayAmp * 0.42 * ramp
      );
    }

    start() {
      if (this.rafId !== null) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
        this.lastTime = now;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    update(dt) {
      this.elapsed += dt;

      // Advance entry animation clock
      if (this.bouquet && !this.entryFinished) {
        this.entryTime += dt;
        if (this.entryTime >= this.bouquet.entryTotalTime) {
          this.entryFinished = true;
          if (this.onEntryComplete) this.onEntryComplete();
        }
      }

      // Smooth camera interpolation
      const camLerp = 1 - Math.exp(-10 * dt);
      this.zoom = lerp(this.zoom, this.targetZoom, camLerp);
      this.panX = lerp(this.panX, this.targetPanX, camLerp);
      this.panY = lerp(this.panY, this.targetPanY, camLerp);

      // Gentle cursor parallax
      const pLerp = 1 - Math.exp(-4.2 * dt);
      this.parallaxX = lerp(this.parallaxX, this.targetParallaxX, pLerp);
      this.parallaxY = lerp(this.parallaxY, this.targetParallaxY, pLerp);

      // Drift ambient stardust & whispers
      if (!this.reducedMotion) {
        for (let i = 0; i < this.motes.length; i++) {
          const m = this.motes[i];
          m.y += m.vy * dt;
          m.x += (m.vx + Math.sin(this.elapsed * 0.6 + m.phase) * 7) * dt;
          if (m.y < -520) {
            m.y = 500;
            m.x = (Math.random() - 0.5) * 900;
          }
        }
      }

      // Advance click ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        this.ripples[i].age += dt;
        if (this.ripples[i].age >= this.ripples[i].duration) {
          this.ripples.splice(i, 1);
        }
      }

      // Advance burst whispers
      for (let i = this.burstWhispers.length - 1; i >= 0; i--) {
        const bw = this.burstWhispers[i];
        bw.age += dt;
        bw.x += bw.vx * dt;
        bw.y += bw.vy * dt;
        bw.vx *= Math.pow(0.45, dt);
        bw.vy -= 4 * dt;
        if (bw.age >= bw.duration) {
          this.burstWhispers.splice(i, 1);
        }
      }
    }

    render() {
      if (!this.bouquet) return;
      const ctx = this.ctx;
      const dpr = this.dpr;
      const w = this.width;
      const h = this.height;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scale = this.baseScale * this.zoom;
      const ox = this.baseOffsetX + this.panX;
      const oy = this.baseOffsetY + this.panY;

      // Ambient drifting motes behind bouquet
      this._renderMotes(ctx, ox, oy, scale, true);

      // Draw bouquet either in choreographed entry flight, cached settled mode, or live high-zoom vector mode
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      if (!this.entryFinished) {
        this._renderEntryFrame(ctx);
      } else if (this.zoom > 1.75 || !this.cachesReady) {
        this._renderVectorBouquet(ctx, null);
      } else {
        this._renderCachedBouquet(ctx);
      }

      // Interactive tap ripples
      this._renderRipples(ctx);

      // Burst "I Love You" whispers
      this._renderBurstWhispers(ctx);

      ctx.restore();

      // Foreground soft pollen dust
      this._renderMotes(ctx, ox, oy, scale, false);

      // Live vector magnifying loupe (crystal optical glass revealing razor-sharp typography)
      if (this.loupeEnabled && this.pointerActive) {
        this._renderLoupe(ctx, ox, oy, scale);
      }
    }

    /** Choreographed entry flight: thousands of "I Love You" swirl into botanical form */
    _renderEntryFrame(ctx) {
      const tNow = this.entryTime;
      const globalFade = clamp(tNow / 1.4, 0, 1);

      // Softly bloom volumetric washes in behind incoming words
      if (globalFade > 0.15) {
        this._drawWashes(ctx, this.bouquet.washes, clamp((tNow - 1.1) / 2.6, 0, 0.85));
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Fast bucketed draw grouped by font string (minimizes font state switches!)
      for (let b = 0; b < this.entryBuckets.length; b++) {
        const bucket = this.entryBuckets[b];
        ctx.font = bucket.font;
        const items = bucket.items;

        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          const local = tNow - p.delay;
          if (local <= 0) continue;

          const u = clamp(local / p.duration, 0, 1);
          const eased = easeOutQuint(u);
          const swirlEnv = Math.sin(u * Math.PI) * (1 - u);

          // Curved graceful inward swoop
          const dx = p.x - p.entryX;
          const dy = p.y - p.entryY;
          const px = p.entryX + dx * eased - dy * p.swirl * 0.22 * swirlEnv;
          const py = p.entryY + dy * eased + dx * p.swirl * 0.22 * swirlEnv;

          const ang = p.entryAngle + (p.angle - p.entryAngle) * eased;
          const alpha = clamp(u / 0.34, 0, 1);
          const scl = lerp(0.58, 1.0, eased) + Math.sin(u * Math.PI) * 0.08;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(px, py);
          ctx.rotate(ang);
          if (scl !== 1) ctx.scale(scl, scl);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, 0, 0);
          ctx.restore();
        }
      }
    }

    /** Ultra-smooth settled mode using high-DPI offscreen group caches + living wind sway */
    _renderCachedBouquet(ctx) {
      const t = this.elapsed;
      const groups = this.bouquet.groups;

      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        const cache = this.groupCaches.get(g.id);
        if (!cache) continue;

        const depthFactor = (g.layerOrder - 12) * 0.65;
        const px = this.parallaxX * depthFactor * (this.zoom <= 1.25 ? 1 : 0.25);
        const py = this.parallaxY * depthFactor * (this.zoom <= 1.25 ? 0.85 : 0.2);
        const sway = this._groupSway(g, t);

        ctx.save();
        ctx.translate(g.pivotX + px, g.pivotY + py);
        if (sway !== 0) ctx.rotate(sway);
        ctx.translate(-g.pivotX, -g.pivotY);
        ctx.drawImage(cache.canvas, cache.ox, cache.oy, cache.lw, cache.lh);
        ctx.restore();
      }
    }

    /** True native vector rendering (used when zoomed deeply OR inside the optical loupe) */
    _renderVectorBouquet(ctx, clipBounds) {
      const t = this.elapsed;
      const groups = this.bouquet.groups;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Group washes once for quick lookup
      const washByGroup = new Map();
      for (let i = 0; i < this.bouquet.washes.length; i++) {
        const w = this.bouquet.washes[i];
        if (!washByGroup.has(w.groupId)) washByGroup.set(w.groupId, []);
        washByGroup.get(w.groupId).push(w);
      }

      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        const list = this.bouquet.groupParticles.get(g.id);
        if (!list || list.length === 0) continue;

        // Spatial cull when rendering inside the optical loupe
        if (clipBounds && g.bounds) {
          if (
            g.bounds.maxX + 40 < clipBounds.minX ||
            g.bounds.minX - 40 > clipBounds.maxX ||
            g.bounds.maxY + 40 < clipBounds.minY ||
            g.bounds.minY - 40 > clipBounds.maxY
          ) {
            continue;
          }
        }

        const depthFactor = (g.layerOrder - 12) * 0.65;
        const px = this.parallaxX * depthFactor * (this.zoom <= 1.25 ? 1 : 0.25);
        const py = this.parallaxY * depthFactor * (this.zoom <= 1.25 ? 0.85 : 0.2);
        const sway = this._groupSway(g, t);

        ctx.save();
        ctx.translate(g.pivotX + px, g.pivotY + py);
        if (sway !== 0) ctx.rotate(sway);
        ctx.translate(-g.pivotX, -g.pivotY);

        const ws = washByGroup.get(g.id);
        if (ws) this._drawWashes(ctx, ws, 1);

        let lastFont = '';
        for (let k = 0; k < list.length; k++) {
          const p = list[k];
          if (clipBounds) {
            if (p.x < clipBounds.minX || p.x > clipBounds.maxX || p.y < clipBounds.minY || p.y > clipBounds.maxY) {
              continue;
            }
          }
          const fontStr = `${p.italic ? 'italic ' : ''}${p.weight} ${p.size.toFixed(1)}px ${FONT_FAMILY}`;
          if (fontStr !== lastFont) {
            ctx.font = fontStr;
            lastFont = fontStr;
          }
          ctx.fillStyle = p.color;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillText(p.text, 0, 0);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    _renderMotes(ctx, ox, oy, scale, backLayer) {
      const start = backLayer ? 0 : Math.floor(this.motes.length / 2);
      const end = backLayer ? Math.floor(this.motes.length / 2) : this.motes.length;
      const t = this.elapsed;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = start; i < end; i++) {
        const m = this.motes[i];
        const pulse = 0.45 + 0.55 * Math.sin(t * 1.4 + m.phase);
        const col = this.theme.dust[m.colorIdx];
        ctx.globalAlpha = pulse * (this.entryFinished ? 0.65 : 0.42);
        if (m.isText) {
          ctx.font = `italic 400 7.5px ${FONT_FAMILY}`;
          ctx.fillStyle = col;
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(Math.sin(t * 0.5 + m.phase) * 0.22);
          ctx.fillText(this.phrase, 0, 0);
          ctx.restore();
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _renderRipples(ctx) {
      if (this.ripples.length === 0) return;
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        const u = clamp(rp.age / rp.duration, 0, 1);
        const r = easeOutCubic(u) * rp.maxRadius;
        const alpha = (1 - u) * 0.45;
        ctx.save();
        ctx.strokeStyle = this.theme.petal.margin;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lerp(2.2, 0.5, u);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderBurstWhispers(ctx) {
      if (this.burstWhispers.length === 0) return;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.burstWhispers.length; i++) {
        const bw = this.burstWhispers[i];
        const u = clamp(bw.age / bw.duration, 0, 1);
        const alpha = Math.sin(clamp(u / 0.2, 0, 1) * Math.PI * 0.5) * (1 - Math.pow(u, 1.5));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `italic 500 ${bw.size.toFixed(1)}px ${FONT_FAMILY}`;
        ctx.fillStyle = bw.color;
        ctx.translate(bw.x, bw.y);
        ctx.rotate(bw.angle);
        ctx.fillText(this.phrase, 0, 0);
        ctx.restore();
      }
    }

    /** Crisp crystal magnifying glass showing live vector "I Love You" typography */
    _renderLoupe(ctx, ox, oy, scale) {
      const lx = this.pointerX;
      const ly = this.pointerY;
      const r = this.loupeRadius;
      const mag = this.loupeMag;

      const worldX = (lx - ox) / scale;
      const worldY = (ly - oy) / scale;
      const halfSpan = (r / (scale * mag)) + 34;

      const clipBounds = {
        minX: worldX - halfSpan,
        maxX: worldX + halfSpan,
        minY: worldY - halfSpan,
        maxY: worldY + halfSpan
      };

      ctx.save();

      // Soft drop shadow beneath glass rim
      ctx.save();
      ctx.shadowColor = this.theme.loupe.shadow;
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 8;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.loupe.backdrop;
      ctx.fill();
      ctx.restore();

      // Clip inside glass lens & render razor-sharp vector typography at `mag×`
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = this.theme.loupe.backdrop;
      ctx.fillRect(lx - r, ly - r, r * 2, r * 2);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.scale(scale * mag, scale * mag);
      ctx.translate(-worldX, -worldY);
      this._renderVectorBouquet(ctx, clipBounds);
      ctx.restore();

      // Delicate optical curvature highlight across lens
      const sheen = ctx.createRadialGradient(lx - r * 0.34, ly - r * 0.38, 4, lx, ly, r);
      sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = sheen;
      ctx.fillRect(lx - r, ly - r, r * 2, r * 2);

      ctx.restore();

      // Fine hairline metal/glass bezel
      ctx.save();
      ctx.strokeStyle = this.theme.loupe.rim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = this.theme.loupe.rimInner;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lx, ly, r - 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  global.HerEyes = global.HerEyes || {};
  global.HerEyes.BouquetRenderer = BouquetRenderer;
})(window);
