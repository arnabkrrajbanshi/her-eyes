/**
 * Her Eyes — Curated Botanical Color Palettes
 * Each palette defines rich, natural color stops for every part of the
 * typographic lily bouquet: petals, veins, freckles, stamens, leaves,
 * stems, tissue wrap, satin ribbon, glow, and ambient drifting whispers.
 */
(function (global) {
  'use strict';

  const THEMES = {
    stargazer: {
      id: 'stargazer',
      label: 'Stargazer',
      swatch: '#e6869e',
      metaColor: '#0f0b0d',
      isLight: false,

      // Soft volumetric glow washes behind each bloom (kept delicate & luminous)
      bloomGlow: 'rgba(244, 178, 196, 0.14)',
      petalWash: 'rgba(218, 114, 146, 0.145)',
      petalWashInner: 'rgba(255, 224, 232, 0.12)',
      leafWash: 'rgba(72, 122, 86, 0.13)',
      wrapWash: 'rgba(245, 228, 222, 0.065)',
      ribbonWash: 'rgba(182, 54, 86, 0.16)',

      // Typographic text palettes (interpolated by position/depth)
      petal: {
        throat: '#c9d99a',        // Soft pistachio-cream center throat
        innerMid: '#d44c77',      // Deep stargazer rose heart
        mid: '#e98da7',           // Silky blush pink
        outer: '#fcf2f5',         // Luminous white-pink
        margin: '#fffaf7',        // Crisp alabaster ruffled edge
        vein: '#c23663',          // Deep crimson central midrib
        veinBright: '#ffe9ef',    // Shimmering vein highlight
        freckle: '#9e1f47',       // Signature burgundy throat spots
        backTint: '#2b121c'       // Subtle shadow tint for rear petals
      },
      bud: {
        base: '#4e7852',
        mid: '#97b589',
        tip: '#f2ccd6'
      },
      stamen: {
        filamentBase: '#cfe0a3',
        filamentTip: '#d97a96',
        pistil: '#c9dca0',
        stigma: '#8ab06e',
        antherDark: '#a84f1d',
        antherMid: '#d87b2d',
        antherBright: '#f5be62'
      },
      leaf: {
        shadow: '#1a3826',
        deep: '#2b563b',
        mid: '#4a7f58',
        light: '#76ab7d',
        highlight: '#a7cfa0'
      },
      stem: {
        shadow: '#1d3b29',
        mid: '#386346',
        light: '#64926c'
      },
      wrap: {
        edge: 'rgba(247, 232, 226, 0.34)',
        body: 'rgba(232, 206, 198, 0.22)',
        fold: 'rgba(255, 244, 240, 0.42)'
      },
      ribbon: {
        shadow: '#6e1930',
        mid: '#b83558',
        light: '#df6c8b',
        sheen: '#f9c2d1'
      },
      dust: [
        'rgba(255, 228, 178, 0.72)',
        'rgba(248, 196, 210, 0.62)',
        'rgba(255, 248, 242, 0.56)'
      ],
      loupe: {
        rim: 'rgba(255, 228, 232, 0.55)',
        rimInner: 'rgba(255, 255, 255, 0.16)',
        backdrop: '#140c10',
        shadow: 'rgba(0, 0, 0, 0.62)'
      }
    },

    ivory: {
      id: 'ivory',
      label: 'Moonlit Ivory',
      swatch: '#f4ebd2',
      metaColor: '#0b0f0d',
      isLight: false,

      bloomGlow: 'rgba(246, 240, 212, 0.13)',
      petalWash: 'rgba(244, 236, 214, 0.14)',
      petalWashInner: 'rgba(255, 252, 238, 0.115)',
      leafWash: 'rgba(78, 128, 92, 0.12)',
      wrapWash: 'rgba(238, 232, 216, 0.065)',
      ribbonWash: 'rgba(216, 188, 134, 0.16)',

      petal: {
        throat: '#b8cb7a',
        innerMid: '#dfd9b4',
        mid: '#f0ead6',
        outer: '#faf7ee',
        margin: '#ffffff',
        vein: '#c8c49a',
        veinBright: '#fffef8',
        freckle: '#9b9e62',
        backTint: '#161c17'
      },
      bud: {
        base: '#43694a',
        mid: '#87ab7f',
        tip: '#f2eed8'
      },
      stamen: {
        filamentBase: '#bed48f',
        filamentTip: '#e6dfbe',
        pistil: '#c5d698',
        stigma: '#7ea463',
        antherDark: '#9e5c16',
        antherMid: '#cf8c2b',
        antherBright: '#f6d46d'
      },
      leaf: {
        shadow: '#173022',
        deep: '#274d36',
        mid: '#447555',
        light: '#72a37a',
        highlight: '#a6cca2'
      },
      stem: {
        shadow: '#193224',
        mid: '#345a41',
        light: '#5e8b67'
      },
      wrap: {
        edge: 'rgba(242, 236, 220, 0.34)',
        body: 'rgba(224, 216, 198, 0.22)',
        fold: 'rgba(255, 250, 236, 0.42)'
      },
      ribbon: {
        shadow: '#6b532d',
        mid: '#a8874e',
        light: '#d4b880',
        sheen: '#f6e8c3'
      },
      dust: [
        'rgba(252, 234, 174, 0.72)',
        'rgba(232, 240, 222, 0.56)',
        'rgba(255, 252, 240, 0.58)'
      ],
      loupe: {
        rim: 'rgba(240, 236, 210, 0.55)',
        rimInner: 'rgba(255, 255, 255, 0.16)',
        backdrop: '#0f1512',
        shadow: 'rgba(0, 0, 0, 0.62)'
      }
    },

    parchment: {
      id: 'parchment',
      label: 'Parchment',
      swatch: '#b84a68',
      metaColor: '#f3e9dd',
      isLight: true,

      bloomGlow: 'rgba(196, 98, 126, 0.11)',
      petalWash: 'rgba(202, 108, 134, 0.15)',
      petalWashInner: 'rgba(255, 248, 244, 0.28)',
      leafWash: 'rgba(64, 112, 76, 0.11)',
      wrapWash: 'rgba(156, 116, 96, 0.065)',
      ribbonWash: 'rgba(148, 42, 68, 0.13)',

      petal: {
        throat: '#7d9148',
        innerMid: '#a92c54',
        mid: '#cb5679',
        outer: '#9b425c',
        margin: '#6e283f',
        vein: '#8c1d42',
        veinBright: '#d66e8d',
        freckle: '#6a1230',
        backTint: '#e6d6ca'
      },
      bud: {
        base: '#385c3f',
        mid: '#63885e',
        tip: '#b45a73'
      },
      stamen: {
        filamentBase: '#6e8740',
        filamentTip: '#ab4b69',
        pistil: '#68823c',
        stigma: '#4d6f39',
        antherDark: '#7a350e',
        antherMid: '#b05b1a',
        antherBright: '#d48228'
      },
      leaf: {
        shadow: '#1e3a28',
        deep: '#2f593c',
        mid: '#477652',
        light: '#649269',
        highlight: '#80a87e'
      },
      stem: {
        shadow: '#213f2b',
        mid: '#396244',
        light: '#56815e'
      },
      wrap: {
        edge: 'rgba(130, 88, 72, 0.34)',
        body: 'rgba(146, 108, 92, 0.22)',
        fold: 'rgba(104, 66, 52, 0.42)'
      },
      ribbon: {
        shadow: '#541427',
        mid: '#962948',
        light: '#bd4c6c',
        sheen: '#de839d'
      },
      dust: [
        'rgba(176, 98, 52, 0.45)',
        'rgba(166, 62, 92, 0.40)',
        'rgba(120, 86, 72, 0.32)'
      ],
      loupe: {
        rim: 'rgba(116, 48, 66, 0.45)',
        rimInner: 'rgba(255, 255, 255, 0.45)',
        backdrop: '#f8f1e8',
        shadow: 'rgba(62, 32, 38, 0.24)'
      }
    }
  };

  const THEME_ORDER = ['stargazer', 'ivory', 'parchment'];

  global.HerEyes = global.HerEyes || {};
  global.HerEyes.THEMES = THEMES;
  global.HerEyes.THEME_ORDER = THEME_ORDER;
})(window);
