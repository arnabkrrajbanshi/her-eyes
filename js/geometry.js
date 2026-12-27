/**
 * Her Eyes — Parametric Botanical Geometry Engine
 * Sculpted lily blooms, curved petals, stamens, anthers, buds, arching leaves,
 * graceful stems, tissue wrap collar, and a satin ribbon bow — built entirely
 * out of thousands of individually positioned, rotated, sized, and shaded
 * "I Love You" typography particles.
 */
(function (global) {
  'use strict';

  /* Seeded deterministic PRNG for stable, artfully balanced layouts */
  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Lightweight hex color helpers */
  function parseColor(str) {
    if (!str) return { r: 255, g: 255, b: 255, a: 1 };
    if (str.startsWith('#')) {
      let hex = str.slice(1);
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      const n = parseInt(hex, 16);
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
    }
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] !== undefined ? parts[3] : 1 };
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function mixRgb(c1, c2, t) {
    const k = clamp(t, 0, 1);
    return {
      r: Math.round(lerp(c1.r, c2.r, k)),
      g: Math.round(lerp(c1.g, c2.g, k)),
      b: Math.round(lerp(c1.b, c2.b, k)),
      a: lerp(c1.a, c2.a, k)
    };
  }

  function toCss(c, alphaOverride) {
    const a = alphaOverride !== undefined ? clamp(alphaOverride, 0, 1) : c.a;
    return `rgba(${c.r},${c.g},${c.b},${a.toFixed(3)})`;
  }

  /* 3D rotation helpers (for convincing tilted lily cups) */
  function rotateX(p, a) {
    const ca = Math.cos(a), sa = Math.sin(a);
    return { x: p.x, y: p.y * ca - p.z * sa, z: p.y * sa + p.z * ca };
  }
  function rotateY(p, a) {
    const ca = Math.cos(a), sa = Math.sin(a);
    return { x: p.x * ca + p.z * sa, y: p.y, z: -p.x * sa + p.z * ca };
  }
  function rotateZ(p, a) {
    const ca = Math.cos(a), sa = Math.sin(a);
    return { x: p.x * ca - p.y * sa, y: p.x * sa + p.y * ca, z: p.z };
  }

  function evalCubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const uu = u * u, uuu = uu * u;
    const tt = t * t, ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  function evalCubicTangent(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return {
      x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
      y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
    };
  }

  /* Classic lanceolate-ovate lily petal width profile */
  function lilyPetalWidth(t, isInner) {
    const base = isInner ? 1.24 : 0.98;
    // Narrow throat -> generous silky belly at t≈0.42 -> graceful pointed tip
    if (t < 0.42) {
      const k = t / 0.42;
      return base * (0.18 + 0.82 * Math.sin(k * Math.PI * 0.5));
    }
    const k = (t - 0.42) / 0.58;
    return base * Math.pow(Math.max(0, 1 - k), 1.08) * (1 + 0.28 * k);
  }

  /**
   * Build the full bouquet particle dataset & group metadata.
   * Returned coordinates live in logical bouquet space centered around (0, 0),
   * roughly x ∈ [-380, 380], y ∈ [-440, 440].
   */
  function generateBouquet(theme, phrase) {
    const rng = createRng(20261227);
    const cleanPhrase = (phrase || 'I Love You').trim() || 'I Love You';

    // Pre-parse theme colors once
    const C = {
      petalThroat: parseColor(theme.petal.throat),
      petalInnerMid: parseColor(theme.petal.innerMid),
      petalMid: parseColor(theme.petal.mid),
      petalOuter: parseColor(theme.petal.outer),
      petalMargin: parseColor(theme.petal.margin),
      petalVein: parseColor(theme.petal.vein),
      petalVeinBright: parseColor(theme.petal.veinBright),
      petalFreckle: parseColor(theme.petal.freckle),
      petalBackTint: parseColor(theme.petal.backTint),

      budBase: parseColor(theme.bud.base),
      budMid: parseColor(theme.bud.mid),
      budTip: parseColor(theme.bud.tip),

      filamentBase: parseColor(theme.stamen.filamentBase),
      filamentTip: parseColor(theme.stamen.filamentTip),
      pistil: parseColor(theme.stamen.pistil),
      stigma: parseColor(theme.stamen.stigma),
      antherDark: parseColor(theme.stamen.antherDark),
      antherMid: parseColor(theme.stamen.antherMid),
      antherBright: parseColor(theme.stamen.antherBright),

      leafShadow: parseColor(theme.leaf.shadow),
      leafDeep: parseColor(theme.leaf.deep),
      leafMid: parseColor(theme.leaf.mid),
      leafLight: parseColor(theme.leaf.light),
      leafHighlight: parseColor(theme.leaf.highlight),

      stemShadow: parseColor(theme.stem.shadow),
      stemMid: parseColor(theme.stem.mid),
      stemLight: parseColor(theme.stem.light),

      wrapEdge: parseColor(theme.wrap.edge),
      wrapBody: parseColor(theme.wrap.body),
      wrapFold: parseColor(theme.wrap.fold),

      ribbonShadow: parseColor(theme.ribbon.shadow),
      ribbonMid: parseColor(theme.ribbon.mid),
      ribbonLight: parseColor(theme.ribbon.light),
      ribbonSheen: parseColor(theme.ribbon.sheen)
    };

    const particles = [];
    const groups = [];     // Logical sway groups for silky 60-120fps settled animation
    const washes = [];     // Ultra-subtle translucent silk glow backdrops
    const bloomsMeta = []; // Bloom hit targets for interactive tap ripples

    const waist = { x: 0, y: 212 };

    // Helper to push a particle with randomized flight-entry origin
    function addParticle(opts) {
      // Entry scatter vector: graceful wide swirl across the canvas
      const scatterAngle = rng() * Math.PI * 2;
      const scatterDist = 260 + rng() * 520;
      const entryX = opts.x + Math.cos(scatterAngle) * scatterDist * 1.15;
      const entryY = opts.y + Math.sin(scatterAngle) * scatterDist * 0.85 - 40 + rng() * 140;
      const entryAngle = opts.angle + (rng() - 0.5) * 3.8;

      particles.push({
        id: particles.length,
        groupId: opts.groupId,
        kind: opts.kind,
        text: opts.text || cleanPhrase,
        x: opts.x,
        y: opts.y,
        z: opts.z !== undefined ? opts.z : 0,
        angle: opts.angle,
        size: opts.size,
        weight: opts.weight || 400,
        italic: !!opts.italic,
        color: opts.color,
        alpha: opts.alpha !== undefined ? opts.alpha : 1,
        // Entry animation state
        entryX,
        entryY,
        entryAngle,
        delay: opts.delay || 0,
        duration: opts.duration || (1.25 + rng() * 0.45),
        swirl: (rng() - 0.5) * 1.35,
        shimmerPhase: rng() * Math.PI * 2,
        shimmerAmp: opts.shimmerAmp || 0.08
      });
    }

    function addGroup(id, pivotX, pivotY, layerOrder, swayAmp, swayFreq, swayPhase) {
      groups.push({ id, pivotX, pivotY, layerOrder, swayAmp, swayFreq, swayPhase, bounds: null });
    }

    // ------------------------------------------------------------------
    // 1. TISSUE WRAP COLLAR (delicate airy florist parchment framing)
    // ------------------------------------------------------------------
    addGroup('wrap-back', waist.x, waist.y, 1, 0.008, 0.72, 0.4);
    washes.push({ groupId: 'wrap-back', kind: 'wrap-cone', x: 0, y: 120, rx: 245, ry: 210, color: theme.wrapWash });

    // Sweeping back fan arcs forming an unmistakable bouquet wrap silhouette
    const backArcs = [
      { x0: -255, y0: -98, x1: -110, y1: -178, x2: 110, y2: -178, x3: 255, y3: -98, rows: 3, count: 14 },
      { x0: -282, y0: -28, x1: -185, y1: 118, x2: -62, y2: 196, x3: -8, y3: 212, rows: 3, count: 12 },
      { x0: 282, y0: -28, x1: 185, y1: 118, x2: 62, y2: 196, x3: 8, y3: 212, rows: 3, count: 12 },
      { x0: -270, y0: -60, x1: -222, y1: 72, x2: -94, y2: 188, x3: -10, y3: 212, rows: 2, count: 11 },
      { x0: 270, y0: -60, x1: 222, y1: 72, x2: 94, y2: 188, x3: 10, y3: 212, rows: 2, count: 11 }
    ];

    backArcs.forEach((arc, ai) => {
      for (let r = 0; r < arc.rows; r++) {
        const inset = r * 14;
        const p0 = { x: arc.x0 * (1 - inset * 0.0022), y: arc.y0 + inset * (ai === 0 ? 1.15 : 0.65) };
        const p1 = { x: arc.x1 * (1 - inset * 0.002), y: arc.y1 + inset * (ai === 0 ? 1.1 : 0.55) };
        const p2 = { x: arc.x2 * (1 - inset * 0.0018), y: arc.y2 + inset * (ai === 0 ? 1.1 : 0.45) };
        const p3 = { x: arc.x3 * (1 - inset * 0.0015), y: arc.y3 + inset * (ai === 0 ? 1.05 : 0.1) };

        for (let i = 0; i <= arc.count; i++) {
          const t = i / arc.count;
          const pt = evalCubic(p0, p1, p2, p3, t);
          const tg = evalCubicTangent(p0, p1, p2, p3, t);
          let ang = Math.atan2(tg.y, tg.x);
          if (ang > Math.PI / 2) ang -= Math.PI;
          if (ang < -Math.PI / 2) ang += Math.PI;
          const col = r === 0 ? C.wrapFold : r === 1 ? C.wrapEdge : C.wrapBody;
          addParticle({
            groupId: 'wrap-back',
            kind: 'wrap',
            x: pt.x + (rng() - 0.5) * 3,
            y: pt.y + (rng() - 0.5) * 3,
            z: -120 - r * 5,
            angle: ang,
            size: r === 0 ? 6.6 : 6.0,
            italic: true,
            color: toCss(col, col.a * (0.72 + rng() * 0.35)),
            alpha: 1,
            delay: 0.25 + t * 0.55 + r * 0.12 + rng() * 0.18,
            duration: 1.45,
            shimmerAmp: 0.04
          });
        }
      }
    });

    // Pleated lower wrap skirt radiating cleanly below the ribbon waist
    for (let s = -4; s <= 4; s++) {
      const f = s / 4;
      const p0 = { x: f * 18, y: 214 };
      const p1 = { x: f * 48, y: 278 };
      const p2 = { x: f * 88, y: 344 };
      const p3 = { x: f * 124, y: 404 - Math.abs(f) * 26 };
      const steps = 9;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const pt = evalCubic(p0, p1, p2, p3, t);
        const tg = evalCubicTangent(p0, p1, p2, p3, t);
        let ang = Math.atan2(tg.y, tg.x);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        const isEdge = Math.abs(s) === 4 || Math.abs(s) === 2;
        const col = isEdge ? C.wrapEdge : C.wrapBody;
        addParticle({
          groupId: 'wrap-back',
          kind: 'wrap',
          x: pt.x + (rng() - 0.5) * 2,
          y: pt.y + (rng() - 0.5) * 2,
          z: -80 + Math.abs(s) * 2,
          angle: ang,
          size: 5.9 + t * 0.8,
          italic: true,
          color: toCss(col, col.a * (0.65 + (1 - t * 0.3) * 0.45)),
          alpha: 1,
          delay: 0.55 + t * 0.55 + Math.abs(f) * 0.25,
          duration: 1.35,
          shimmerAmp: 0.03
        });
      }
    }

    // ------------------------------------------------------------------
    // 2. BOUQUET LAYOUT DEFINITIONS (6 open lilies + 3 soaring buds)
    // ------------------------------------------------------------------
    const lilies = [
      // Back / outer blooms first (painterly depth)
      { id: 'lily-ul', x: -132, y: -260, scale: 0.90, tilt: 0.38, yaw: -0.26, roll: -0.32, zBase: -32, layer: 12, delay: 2.05, stemCutX: -36 },
      { id: 'lily-ur', x: 148, y: -242, scale: 0.92, tilt: 0.36, yaw: 0.28, roll: 0.28, zBase: -28, layer: 13, delay: 2.20, stemCutX: 34 },
      { id: 'lily-ml', x: -214, y: -42, scale: 0.90, tilt: 0.34, yaw: -0.34, roll: -0.52, zBase: -18, layer: 14, delay: 2.38, stemCutX: -54 },
      { id: 'lily-mr', x: 214, y: -34, scale: 0.92, tilt: 0.34, yaw: 0.34, roll: 0.50, zBase: -16, layer: 15, delay: 2.52, stemCutX: 52 },
      { id: 'lily-lr', x: 108, y: 78, scale: 0.84, tilt: 0.24, yaw: 0.18, roll: 0.24, zBase: 14, layer: 17, delay: 2.70, stemCutX: 24 },
      // Hero center bloom shines prominently in front
      { id: 'lily-hero', x: -16, y: -112, scale: 1.18, tilt: 0.12, yaw: -0.06, roll: 0.08, zBase: 40, layer: 18, delay: 1.65, stemCutX: -6 }
    ];

    const buds = [
      { id: 'bud-top', x: 22, y: -362, angle: -0.08, scale: 1.0, zBase: -46, layer: 10, delay: 1.40, stemCutX: 6 },
      { id: 'bud-left', x: -246, y: -196, angle: -0.78, scale: 0.92, zBase: -44, layer: 10, delay: 1.52, stemCutX: -48 },
      { id: 'bud-right', x: 256, y: -172, angle: 0.82, scale: 0.90, zBase: -42, layer: 10, delay: 1.60, stemCutX: 46 }
    ];

    // ------------------------------------------------------------------
    // 3. SWEEPING STEMS (converging cleanly through the waist tie)
    // ------------------------------------------------------------------
    addGroup('stems', waist.x, waist.y, 4, 0.011, 0.82, 0.9);

    const allHeads = [
      ...lilies.map((l) => ({ x: l.x, y: l.y + 18, cutX: l.stemCutX, delay: 0.45 + (l.delay - 1.5) * 0.25, z: -20 })),
      ...buds.map((b) => ({ x: b.x, y: b.y + 24, cutX: b.stemCutX, delay: 0.4 + (b.delay - 1.3) * 0.25, z: -26 }))
    ];

    allHeads.forEach((h, idx) => {
      const p0 = { x: h.cutX, y: 392 + (idx % 3) * 8 };
      const p1 = { x: h.cutX * 0.28 + (rng() - 0.5) * 6, y: waist.y + 16 };
      const p2 = { x: h.x * 0.34, y: lerp(waist.y, h.y, 0.55) };
      const p3 = { x: h.x, y: h.y };

      const count = 26;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const pt = evalCubic(p0, p1, p2, p3, t);
        const tg = evalCubicTangent(p0, p1, p2, p3, t);
        const ang = Math.atan2(tg.y, tg.x);
        const flip = ang > Math.PI / 2 || ang < -Math.PI / 2 ? Math.PI : 0;

        // Dual strands give each stem a gentle cylindrical highlight & shadow
        [-1, 1].forEach((side) => {
          const nx = -Math.sin(ang) * side * 2.7;
          const ny = Math.cos(ang) * side * 2.7;
          const col = side < 0 ? C.stemShadow : mixRgb(C.stemMid, C.stemLight, 0.35 + t * 0.55);
          addParticle({
            groupId: 'stems',
            kind: 'stem',
            x: pt.x + nx,
            y: pt.y + ny,
            z: h.z + side * 2,
            angle: ang + flip,
            size: 5.5 + (1 - Math.abs(t - 0.5)) * 0.9,
            weight: 400,
            color: toCss(col, side < 0 ? 0.78 : 0.92),
            alpha: 1,
            delay: h.delay + t * 0.72 + rng() * 0.08,
            duration: 1.15,
            shimmerAmp: 0.04
          });
        });
      }
    });

    // ------------------------------------------------------------------
    // 4. ARCHING LANCEOLATE LILY LEAVES (framing the blooms cleanly)
    // ------------------------------------------------------------------
    const leafDefs = [
      // Left sweeping foliage
      { bx: -14, by: 196, cx1: -102, cy1: 122, cx2: -222, cy2: 112, tx: -318, ty: 158, w: 30, layer: 6, delay: 0.85 },
      { bx: -24, by: 152, cx1: -132, cy1: 68, cx2: -246, cy2: 26, tx: -332, ty: 52, w: 28, layer: 6, delay: 0.95 },
      { bx: -34, by: 92, cx1: -148, cy1: -24, cx2: -252, cy2: -108, tx: -312, ty: -146, w: 25, layer: 5, delay: 1.05 },
      { bx: -48, by: 36, cx1: -112, cy1: -112, cx2: -196, cy2: -224, tx: -234, ty: -312, w: 22, layer: 5, delay: 1.12 },
      { bx: -10, by: 148, cx1: -88, cy1: 78, cx2: -162, cy2: 72, tx: -216, ty: 124, w: 28, layer: 16, delay: 1.18 },
      { bx: -6, by: 198, cx1: -56, cy1: 146, cx2: -118, cy2: 148, tx: -164, ty: 204, w: 25, layer: 16, delay: 1.24 },
      { bx: -26, by: -64, cx1: -76, cy1: -158, cx2: -108, cy2: -254, tx: -92, ty: -358, w: 21, layer: 5, delay: 1.08 },
      // Right sweeping foliage
      { bx: 14, by: 196, cx1: 102, cy1: 124, cx2: 224, cy2: 112, tx: 320, ty: 162, w: 30, layer: 6, delay: 0.88 },
      { bx: 24, by: 150, cx1: 134, cy1: 68, cx2: 250, cy2: 28, tx: 334, ty: 56, w: 28, layer: 6, delay: 0.98 },
      { bx: 36, by: 88, cx1: 150, cy1: -26, cx2: 254, cy2: -112, tx: 314, ty: -148, w: 24, layer: 5, delay: 1.06 },
      { bx: 48, by: 38, cx1: 116, cy1: -116, cx2: 196, cy2: -226, tx: 238, ty: -316, w: 22, layer: 5, delay: 1.14 },
      { bx: 12, by: 150, cx1: 92, cy1: 86, cx2: 168, cy2: 88, tx: 218, ty: 144, w: 26, layer: 16, delay: 1.20 },
      { bx: 6, by: 202, cx1: 58, cy1: 152, cx2: 122, cy2: 156, tx: 166, ty: 212, w: 24, layer: 16, delay: 1.28 },
      { bx: 34, by: -68, cx1: 78, cy1: -162, cx2: 104, cy2: -256, tx: 96, ty: -356, w: 20, layer: 5, delay: 1.10 },
      // Soft collar accent leaves behind hero center
      { bx: -2, by: 170, cx1: -34, cy1: 74, cx2: -56, cy2: -18, tx: -34, ty: -92, w: 23, layer: 5, delay: 1.02 },
      { bx: 6, by: 172, cx1: 42, cy1: 76, cx2: 68, cy2: -22, tx: 54, ty: -96, w: 22, layer: 5, delay: 1.04 }
    ];

    leafDefs.forEach((lf, idx) => {
      const gId = `leaf-${idx}`;
      addGroup(gId, lf.bx, lf.by, lf.layer, 0.02 + rng() * 0.015, 0.95 + rng() * 0.35, rng() * Math.PI * 2);

      const p0 = { x: lf.bx, y: lf.by };
      const p1 = { x: lf.cx1, y: lf.cy1 };
      const p2 = { x: lf.cx2, y: lf.cy2 };
      const p3 = { x: lf.tx, y: lf.ty };

      // 5 longitudinal strands across each slender arching lily leaf
      const strands = [-1.0, -0.5, 0.0, 0.5, 1.0];
      strands.forEach((v) => {
        const isEdge = Math.abs(v) > 0.85;
        const isSpine = Math.abs(v) < 0.1;
        const steps = isEdge ? 10 : isSpine ? 10 : 8;

        for (let i = 0; i <= steps; i++) {
          const t = 0.04 + (i / steps) * 0.92;
          const pt = evalCubic(p0, p1, p2, p3, t);
          const tg = evalCubicTangent(p0, p1, p2, p3, t);
          const ang = Math.atan2(tg.y, tg.x);
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);

          // Graceful narrow lanceolate width envelope
          const widthEnv = Math.sin(Math.pow(t, 0.78) * Math.PI);
          const off = v * lf.w * 0.5 * widthEnv;
          const flip = ang > Math.PI / 2 || ang < -Math.PI / 2 ? Math.PI : 0;

          let col;
          if (isSpine) {
            col = mixRgb(C.leafLight, C.leafHighlight, t * 0.6);
          } else if (v > 0.5) {
            col = mixRgb(C.leafMid, C.leafLight, 0.4 + t * 0.5);
          } else if (v < -0.5) {
            col = mixRgb(C.leafShadow, C.leafDeep, 0.35 + t * 0.45);
          } else {
            col = mixRgb(C.leafDeep, C.leafMid, 0.3 + t * 0.6);
          }

          addParticle({
            groupId: gId,
            kind: 'leaf',
            x: pt.x + nx * off,
            y: pt.y + ny * off,
            z: (lf.layer > 10 ? 12 : -36) + v * 2,
            angle: ang + flip,
            size: isSpine ? 5.6 + widthEnv * 1.1 : 5.0 + widthEnv * 1.2,
            weight: isSpine ? 500 : 400,
            italic: isEdge,
            color: toCss(col, isSpine ? 0.92 : isEdge ? 0.84 : 0.76),
            alpha: 1,
            delay: lf.delay + t * 0.85 + Math.abs(v) * 0.14 + rng() * 0.06,
            duration: 1.25,
            shimmerAmp: 0.05
          });
        }
      });
    });

    // ------------------------------------------------------------------
    // 5. UNOPENED LILY BUDS (sculpted ribbed teardrops)
    // ------------------------------------------------------------------
    buds.forEach((b) => {
      addGroup(b.id, b.x, b.y + 30, b.layer, 0.024, 1.08 + rng() * 0.25, rng() * Math.PI * 2);
      const budLen = 78 * b.scale;
      const budWid = 24 * b.scale;
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle);

      const ribs = [-1.0, -0.62, -0.25, 0.12, 0.52, 0.92];
      ribs.forEach((rv) => {
        const steps = 11;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const env = Math.sin(Math.pow(t, 0.65) * Math.PI) * (1 - t * 0.25);
          const lx = rv * budWid * 0.55 * env;
          const ly = -t * budLen;

          const wx = b.x + lx * ca - ly * sa;
          const wy = b.y + 22 + lx * sa + ly * ca;

          // Tangent along rib
          const nextT = Math.min(1, t + 0.04);
          const nextEnv = Math.sin(Math.pow(nextT, 0.65) * Math.PI) * (1 - nextT * 0.25);
          const dlx = rv * budWid * 0.55 * (nextEnv - env);
          const dly = -(nextT - t) * budLen;
          const dgx = dlx * ca - dly * sa;
          const dgy = dlx * sa + dly * ca;
          let ang = Math.atan2(dgy, dgx);
          if (ang > Math.PI / 2) ang -= Math.PI;
          if (ang < -Math.PI / 2) ang += Math.PI;

          let col;
          if (t < 0.45) {
            col = mixRgb(C.budBase, C.budMid, t / 0.45);
          } else {
            col = mixRgb(C.budMid, C.budTip, (t - 0.45) / 0.55);
          }
          const highlight = Math.abs(rv) < 0.3 ? 0.15 : 0;
          col = mixRgb(col, C.petalMargin, highlight);

          addParticle({
            groupId: b.id,
            kind: 'bud',
            x: wx,
            y: wy,
            z: b.zBase + (1 - Math.abs(rv)) * 8,
            angle: ang,
            size: 5.0 + env * 1.4,
            weight: Math.abs(rv) > 0.8 ? 500 : 400,
            italic: t > 0.65,
            color: toCss(col, 0.85 + (1 - Math.abs(rv)) * 0.14),
            alpha: 1,
            delay: b.delay + t * 0.65 + rng() * 0.1,
            duration: 1.28,
            shimmerAmp: 0.07
          });
        }
      });

      // Exact rotated midpoint of bud body: local (0, -budLen * 0.5)
      const midDist = budLen * 0.5;
      washes.push({
        groupId: b.id,
        kind: 'bud-glow',
        x: b.x + midDist * sa,
        y: b.y + 22 - midDist * ca,
        rx: 26 * b.scale,
        ry: 46 * b.scale,
        angle: b.angle,
        color: theme.petalWash
      });
    });

    // ------------------------------------------------------------------
    // 6. FULL OPEN 3D-PROJECTED LILIES (6 tepals + freckles + stamens)
    // ------------------------------------------------------------------
    lilies.forEach((lily, li) => {
      addGroup(
        lily.id,
        lily.x,
        lily.y,
        lily.layer,
        0.018 + (lily.id === 'lily-hero' ? -0.004 : 0.004),
        0.88 + rng() * 0.24,
        li * 1.15
      );

      bloomsMeta.push({
        id: lily.id,
        x: lily.x,
        y: lily.y,
        radius: 108 * lily.scale
      });

      // Soft ambient volumetric glow behind bloom
      washes.push({
        groupId: lily.id,
        kind: 'bloom-glow',
        x: lily.x,
        y: lily.y,
        rx: 126 * lily.scale,
        ry: 122 * lily.scale,
        color: theme.bloomGlow
      });

      // Helper to project a local 3D bloom point onto 2D bouquet canvas
      function projectBloom(px, py, pz) {
        let p = { x: px, y: py, z: pz };
        p = rotateX(p, lily.tilt);
        p = rotateY(p, lily.yaw);
        p = rotateZ(p, lily.roll);
        // Subtle gentle perspective foreshortening
        const persp = 680 / (680 - p.z);
        return {
          x: lily.x + p.x * lily.scale * persp,
          y: lily.y + p.y * lily.scale * persp,
          z: lily.zBase + p.z * lily.scale
        };
      }

      // 6 petals: 3 outer sepals (0, 2, 4) behind, 3 inner broader petals (1, 3, 5) in front
      const petalConfigs = [];
      for (let p = 0; p < 6; p++) {
        const isInner = p % 2 === 1;
        const baseAngle = (p * Math.PI) / 3 - Math.PI / 2 + 0.14;
        // Calculate projected depth so petals sort accurately
        const sample = projectBloom(Math.cos(baseAngle) * 58, Math.sin(baseAngle) * 58, isInner ? 18 : -4);
        petalConfigs.push({ index: p, isInner, baseAngle, sortZ: sample.z });
      }
      petalConfigs.sort((a, b) => a.sortZ - b.sortZ);

      petalConfigs.forEach((pc) => {
        const isInner = pc.isInner;
        const pLen = (isInner ? 104 : 108) * (0.97 + rng() * 0.06);
        const pMaxW = (isInner ? 48 : 40) * (0.96 + rng() * 0.07);
        const ca = Math.cos(pc.baseAngle), sa = Math.sin(pc.baseAngle);
        const curlDrop = isInner ? 14 : 26; // Classic lily reflex curl at petal tips
        const cupLift = isInner ? 28 : 16;

        // Build soft petal wash polygon for translucent silk presence
        const washPts = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const r = t * pLen;
          const w = pMaxW * lilyPetalWidth(t, isInner);
          const zArch = Math.sin(t * Math.PI * 0.72) * cupLift - Math.pow(t, 2.5) * curlDrop;
          washPts.push(projectBloom(r * ca - w * 0.45 * sa, r * sa + w * 0.45 * ca, zArch));
        }
        for (let i = 8; i >= 0; i--) {
          const t = i / 8;
          const r = t * pLen;
          const w = pMaxW * lilyPetalWidth(t, isInner);
          const zArch = Math.sin(t * Math.PI * 0.72) * cupLift - Math.pow(t, 2.5) * curlDrop;
          washPts.push(projectBloom(r * ca + w * 0.45 * sa, r * sa - w * 0.45 * ca, zArch));
        }
        washes.push({
          groupId: lily.id,
          kind: 'petal-poly',
          points: washPts,
          color: isInner ? theme.petalWashInner : theme.petalWash
        });

        // Longitudinal flowing "I Love You" ribbons across each petal
        const vLines = isInner
          ? [-0.98, -0.74, -0.49, -0.24, 0.0, 0.24, 0.49, 0.74, 0.98]
          : [-0.98, -0.68, -0.35, 0.0, 0.35, 0.68, 0.98];

        const depthFactor = clamp((pc.sortZ - (lily.zBase - 40)) / 95, 0, 1);

        vLines.forEach((v) => {
          const isMargin = Math.abs(v) > 0.9;
          const isVein = Math.abs(v) < 0.08;
          const steps = isMargin ? 12 : isVein ? 11 : 9;

          for (let i = 0; i <= steps; i++) {
            const t = 0.08 + (i / steps) * 0.87;
            const r = t * pLen;
            const halfW = pMaxW * 0.54 * lilyPetalWidth(t, isInner);
            // Gentle ruffled margin undulation characteristic of Oriental lilies
            const ruffle = isMargin ? Math.sin(t * Math.PI * 4.5 + pc.index) * 2.4 : 0;
            const side = v * halfW;

            // Graceful arching cup + curled tip + slight cupped trough across width
            const zArch =
              Math.sin(t * Math.PI * 0.72) * cupLift -
              Math.pow(t, 2.45) * curlDrop +
              (1 - v * v) * -5 +
              (isInner ? 10 : -4) +
              ruffle * 0.8;

            const lx = r * ca - (side + ruffle) * sa;
            const ly = r * sa + (side + ruffle) * ca;
            const pt = projectBloom(lx, ly, zArch);

            // Compute projected tangent along this vein ribbon for crisp curved text orientation
            const t2 = Math.min(0.99, t + 0.03);
            const r2 = t2 * pLen;
            const halfW2 = pMaxW * 0.54 * lilyPetalWidth(t2, isInner);
            const side2 = v * halfW2;
            const zArch2 =
              Math.sin(t2 * Math.PI * 0.72) * cupLift -
              Math.pow(t2, 2.45) * curlDrop +
              (1 - v * v) * -5 +
              (isInner ? 10 : -4);
            const pt2 = projectBloom(r2 * ca - side2 * sa, r2 * sa + side2 * ca, zArch2);

            let ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x);
            // Keep text readable (never completely upside-down)
            if (ang > Math.PI / 2) ang -= Math.PI;
            if (ang < -Math.PI / 2) ang += Math.PI;

            // Botanical color interpolation from throat -> blush center -> alabaster margin
            let col;
            if (t < 0.22) {
              col = mixRgb(C.petalThroat, C.petalInnerMid, t / 0.22);
            } else if (isVein && t < 0.76) {
              col = mixRgb(C.petalVein, C.petalMid, (t - 0.22) / 0.72);
            } else if (isMargin) {
              col = mixRgb(C.petalOuter, C.petalMargin, 0.55 + t * 0.45);
            } else if (Math.abs(v) < 0.52) {
              const innerFade = (t - 0.22) / 0.78;
              col = mixRgb(C.petalInnerMid, C.petalMid, clamp(innerFade * 1.15, 0, 1));
              if (innerFade > 0.65) {
                col = mixRgb(col, C.petalOuter, (innerFade - 0.65) / 0.35);
              }
            } else {
              const edgeFade = (Math.abs(v) - 0.52) / 0.48;
              const baseCol = mixRgb(C.petalMid, C.petalOuter, clamp(t * 0.9, 0, 1));
              col = mixRgb(baseCol, C.petalMargin, edgeFade * 0.82);
            }

            // Softly dim rear petals for convincing 3D bloom depth
            const backShade = theme.isLight
              ? (1 - depthFactor) * 0.12
              : (1 - depthFactor) * 0.28 + (isInner ? 0 : 0.1);
            col = mixRgb(col, C.petalBackTint, backShade);

            // Size gracefully shrinks near throat & very tip
            const envSize = 0.76 + 0.32 * Math.sin(t * Math.PI);
            const size = (isMargin ? 5.9 : isVein ? 5.5 : 5.3) * envSize * (0.86 + lily.scale * 0.18);
            const alpha = (isMargin ? 0.96 : isVein ? 0.92 : 0.80 + (1 - Math.abs(v)) * 0.12) * (0.78 + depthFactor * 0.22);

            addParticle({
              groupId: lily.id,
              kind: 'petal',
              x: pt.x + (rng() - 0.5) * 0.8,
              y: pt.y + (rng() - 0.5) * 0.8,
              z: pt.z,
              angle: ang,
              size,
              weight: isMargin ? 500 : isVein ? 600 : 400,
              italic: isMargin && !isInner,
              color: toCss(col, alpha),
              alpha: 1,
              delay: lily.delay + (isInner ? 0.16 : 0.0) + t * 0.68 + Math.abs(v) * 0.12 + rng() * 0.06,
              duration: 1.25 + rng() * 0.25,
              shimmerAmp: isMargin ? 0.11 : 0.07
            });
          }
        });

        // Signature Stargazer throat freckles (tiny dark-crimson "I Love You" spots)
        const freckleCount = isInner ? 6 : 4;
        for (let f = 0; f < freckleCount; f++) {
          const ft = 0.18 + rng() * 0.38;
          const fv = (rng() - 0.5) * 0.68;
          const r = ft * pLen;
          const side = fv * pMaxW * 0.5 * lilyPetalWidth(ft, isInner);
          const zArch = Math.sin(ft * Math.PI * 0.72) * cupLift - Math.pow(ft, 2.45) * curlDrop + (isInner ? 12 : -2);
          const pt = projectBloom(r * ca - side * sa, r * sa + side * ca, zArch + 1.5);
          addParticle({
            groupId: lily.id,
            kind: 'freckle',
            x: pt.x,
            y: pt.y,
            z: pt.z + 2,
            angle: pc.baseAngle + (rng() - 0.5) * 0.5,
            size: 4.5 + rng() * 1.1,
            weight: 600,
            color: toCss(C.petalFreckle, 0.88),
            alpha: 1,
            delay: lily.delay + 0.45 + ft * 0.6 + rng() * 0.18,
            duration: 1.05,
            shimmerAmp: 0.1
          });
        }
      });

      // Central Pistil + 3-lobed Stigma
      const pistilPts = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const pt = projectBloom(Math.sin(t * 1.4) * 5, -t * 18, 22 + t * 44);
        pistilPts.push(pt);
        if (i > 0) {
          addParticle({
            groupId: lily.id,
            kind: 'stamen',
            x: pt.x,
            y: pt.y,
            z: pt.z + 20,
            angle: Math.atan2(pt.y - pistilPts[i - 1].y, pt.x - pistilPts[i - 1].x),
            size: 4.8 + t * 0.8,
            weight: 500,
            color: toCss(mixRgb(C.pistil, C.stigma, t * 0.75), 0.94),
            alpha: 1,
            delay: lily.delay + 0.65 + t * 0.25,
            duration: 0.95,
            shimmerAmp: 0.08
          });
        }
      }
      const stigmaTip = pistilPts[pistilPts.length - 1];
      for (let k = 0; k < 3; k++) {
        const sa = (k * Math.PI * 2) / 3 + rng() * 0.2;
        addParticle({
          groupId: lily.id,
          kind: 'anther',
          x: stigmaTip.x + Math.cos(sa) * 4.5,
          y: stigmaTip.y + Math.sin(sa) * 4.5,
          z: stigmaTip.z + 22,
          angle: sa,
          size: 5.1,
          weight: 600,
          color: toCss(C.stigma, 0.96),
          alpha: 1,
          delay: lily.delay + 0.88 + k * 0.04,
          duration: 0.85,
          shimmerAmp: 0.1
        });
      }

      // 6 arching Stamens radiating gracefully outward with cinnamon-gold pollen anthers
      for (let s = 0; s < 6; s++) {
        const sa = (s * Math.PI) / 3 - Math.PI / 6 + 0.1 + (rng() - 0.5) * 0.1;
        const sLen = 48 + rng() * 14;
        let prevPt = projectBloom(0, 0, 20);

        for (let i = 1; i <= 5; i++) {
          const t = i / 5;
          const r = Math.sin(t * Math.PI * 0.56) * sLen;
          const z = 18 + Math.sin(t * Math.PI * 0.7) * 46 + (t > 0.7 ? -6 : 0);
          const pt = projectBloom(Math.cos(sa) * r, Math.sin(sa) * r - t * 8, z);

          let ang = Math.atan2(pt.y - prevPt.y, pt.x - prevPt.x);
          if (ang > Math.PI / 2) ang -= Math.PI;
          if (ang < -Math.PI / 2) ang += Math.PI;

          const fCol = mixRgb(C.filamentBase, C.filamentTip, t);
          addParticle({
            groupId: lily.id,
            kind: 'stamen',
            x: pt.x,
            y: pt.y,
            z: pt.z + 18,
            angle: ang,
            size: 4.5 + t * 0.6,
            weight: 400,
            italic: true,
            color: toCss(fCol, 0.92),
            alpha: 1,
            delay: lily.delay + 0.62 + t * 0.28 + s * 0.03,
            duration: 0.95,
            shimmerAmp: 0.09
          });
          prevPt = pt;
        }

        // Velvety burnt-amber / golden pollen anther cluster at each filament tip
        const antherAngle = sa + Math.PI / 2 + (rng() - 0.5) * 0.55;
        for (let a = -2; a <= 2; a++) {
          const ox = Math.cos(antherAngle) * a * 3.2 + (rng() - 0.5) * 1.6;
          const oy = Math.sin(antherAngle) * a * 3.2 + (rng() - 0.5) * 1.6;
          const aCol = a === 0 ? C.antherBright : Math.abs(a) === 1 ? C.antherMid : C.antherDark;
          addParticle({
            groupId: lily.id,
            kind: 'anther',
            x: prevPt.x + ox,
            y: prevPt.y + oy,
            z: prevPt.z + 24 + (2 - Math.abs(a)),
            angle: antherAngle + (rng() - 0.5) * 0.35,
            size: (a === 0 ? 5.6 : 5.0) * (0.9 + lily.scale * 0.14),
            weight: 600,
            color: toCss(aCol, 0.98),
            alpha: 1,
            delay: lily.delay + 0.88 + s * 0.04 + Math.abs(a) * 0.02,
            duration: 0.85,
            shimmerAmp: 0.16
          });
        }
      }
    });

    // ------------------------------------------------------------------
    // 7. SCULPTED SATIN RIBBON BOW (tied cinching band + loops + tails)
    // ------------------------------------------------------------------
    addGroup('ribbon', waist.x, waist.y, 24, 0.012, 0.85, 2.0);
    washes.push({ groupId: 'ribbon', kind: 'bloom-glow', x: waist.x, y: waist.y, rx: 95, ry: 48, color: theme.ribbonWash });

    // Waist cinching band
    for (let r = -2; r <= 2; r++) {
      const steps = 9;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = lerp(-44, 44, t);
        const y = waist.y + r * 6.2 + Math.sin(t * Math.PI) * 5;
        const highlight = 1 - Math.abs(r) / 2.6;
        const col = r === 0
          ? mixRgb(C.ribbonLight, C.ribbonSheen, Math.sin(t * Math.PI) * 0.72)
          : mixRgb(C.ribbonShadow, C.ribbonMid, highlight);
        addParticle({
          groupId: 'ribbon',
          kind: 'ribbon',
          x,
          y,
          z: 88 + highlight * 8,
          angle: (t - 0.5) * 0.12,
          size: 5.7,
          weight: r === 0 ? 600 : 500,
          italic: r === 0,
          color: toCss(col, 0.96),
          alpha: 1,
          delay: 1.15 + Math.abs(t - 0.5) * 0.45 + Math.abs(r) * 0.04,
          duration: 1.15,
          shimmerAmp: 0.08
        });
      }
    }

    // Left & right sculpted satin bow loops
    [-1, 1].forEach((dir) => {
      const loopRows = 6;
      for (let row = 0; row < loopRows; row++) {
        const f = row / (loopRows - 1); // 0 = inner, 1 = outer rim
        const p0 = { x: dir * 6, y: waist.y - 2 };
        const p1 = { x: dir * (78 + f * 38), y: waist.y - (26 + f * 48) };
        const p2 = { x: dir * (102 + f * 38), y: waist.y + (36 - f * 24) };
        const p3 = { x: dir * 6, y: waist.y + 8 + (1 - f) * 6 };

        const steps = 15;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = evalCubic(p0, p1, p2, p3, t);
          const tg = evalCubicTangent(p0, p1, p2, p3, t);
          let ang = Math.atan2(tg.y, tg.x);
          if (ang > Math.PI / 2) ang -= Math.PI;
          if (ang < -Math.PI / 2) ang += Math.PI;

          // Realistic silk sheen band curving near loop crest
          const sheen = Math.pow(Math.sin(t * Math.PI), 2) * (1 - Math.abs(f - 0.62) * 1.4);
          let col = mixRgb(C.ribbonShadow, C.ribbonMid, 0.35 + f * 0.45);
          if (sheen > 0.25) {
            col = mixRgb(col, C.ribbonSheen, clamp(sheen * 0.9, 0, 0.85));
          } else if (f > 0.8) {
            col = mixRgb(col, C.ribbonLight, 0.5);
          }

          addParticle({
            groupId: 'ribbon',
            kind: 'ribbon',
            x: pt.x,
            y: pt.y,
            z: 92 + f * 10 + (dir > 0 ? 1 : 0),
            angle: ang,
            size: 5.5 + sheen * 0.8,
            weight: sheen > 0.45 ? 600 : 500,
            italic: true,
            color: toCss(col, 0.92 + sheen * 0.08),
            alpha: 1,
            delay: 1.28 + t * 0.58 + f * 0.08,
            duration: 1.2,
            shimmerAmp: 0.09
          });
        }
      }

      // Flowing graceful ribbon tail
      const tailRows = 4;
      for (let row = 0; row < tailRows; row++) {
        const f = row / (tailRows - 1) - 0.5;
        const p0 = { x: dir * 10 + f * 12, y: waist.y + 8 };
        const p1 = { x: dir * (46 + f * 18), y: waist.y + 68 };
        const p2 = { x: dir * (18 + f * 26), y: waist.y + 138 };
        const p3 = { x: dir * (70 + f * 28), y: waist.y + 168 + (Math.abs(f) * 12) };

        const steps = 15;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = evalCubic(p0, p1, p2, p3, t);
          const tg = evalCubicTangent(p0, p1, p2, p3, t);
          let ang = Math.atan2(tg.y, tg.x);
          if (ang > Math.PI / 2) ang -= Math.PI;
          if (ang < -Math.PI / 2) ang += Math.PI;

          const sheen = Math.max(0, 1 - Math.abs(f) * 2.2) * Math.sin(t * Math.PI);
          let col = mixRgb(C.ribbonShadow, C.ribbonMid, 0.45 + (1 - Math.abs(f)) * 0.35);
          col = mixRgb(col, C.ribbonSheen, sheen * 0.65);

          addParticle({
            groupId: 'ribbon',
            kind: 'ribbon',
            x: pt.x,
            y: pt.y,
            z: 86 + (1 - Math.abs(f)) * 4,
            angle: ang,
            size: 5.5 + t * 0.5,
            weight: 500,
            italic: true,
            color: toCss(col, 0.9 - t * 0.08),
            alpha: 1,
            delay: 1.55 + t * 0.65 + Math.abs(f) * 0.1,
            duration: 1.25,
            shimmerAmp: 0.07
          });
        }
      }
    });

    // Plump satin bow knot center
    for (let k = 0; k < 22; k++) {
      const ka = rng() * Math.PI * 2;
      const kr = Math.sqrt(rng()) * 16;
      const col = kr < 9
        ? mixRgb(C.ribbonLight, C.ribbonSheen, 0.55)
        : mixRgb(C.ribbonShadow, C.ribbonMid, 0.6);
      addParticle({
        groupId: 'ribbon',
        kind: 'ribbon',
        x: Math.cos(ka) * kr * 1.15,
        y: waist.y + Math.sin(ka) * kr * 0.95,
        z: 112 + (16 - kr),
        angle: (rng() - 0.5) * 0.42,
        size: 5.6,
        weight: 600,
        color: toCss(col, 0.98),
        alpha: 1,
        delay: 1.22 + rng() * 0.35,
        duration: 1.0,
        shimmerAmp: 0.1
      });
    }

    // Sort groups by layer order so back petals/wrap always paint first
    groups.sort((a, b) => a.layerOrder - b.layerOrder);

    // Pre-sort particles inside each group by z-depth for authentic overlapping
    const groupParticles = new Map();
    groups.forEach((g) => groupParticles.set(g.id, []));
    particles.forEach((p) => {
      const list = groupParticles.get(p.groupId);
      if (list) list.push(p);
    });
    groupParticles.forEach((list) => list.sort((a, b) => a.z - b.z));

    // Compute tight bounding boxes per group (for crisp offscreen caching)
    const pad = 42;
    groups.forEach((g) => {
      const list = groupParticles.get(g.id);
      if (!list || list.length === 0) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      g.bounds = {
        minX: minX - pad,
        minY: minY - pad,
        maxX: maxX + pad,
        maxY: maxY + pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2
      };
    });

    // Global bouquet bounds
    let maxDelay = 0;
    for (let i = 0; i < particles.length; i++) {
      const end = particles[i].delay + particles[i].duration;
      if (end > maxDelay) maxDelay = end;
    }

    return {
      phrase: cleanPhrase,
      particles,
      groups,
      groupParticles,
      washes,
      bloomsMeta,
      entryTotalTime: maxDelay,
      bounds: { width: 780, height: 900, centerX: 0, centerY: 16 }
    };
  }

  global.HerEyes = global.HerEyes || {};
  global.HerEyes.generateBouquet = generateBouquet;
})(window);
