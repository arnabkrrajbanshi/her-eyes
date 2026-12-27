# Her Eyes

An interactive botanical lily flower bouquet sculpted from **thousands of `"I Love You"` phrases**, unfolding with a choreographed blooming entry animation.

## Highlights

- **4,000+ individual `"I Love You"` whispers** — arranged along the curved veins, ruffled margins, throat freckles, arching stamens, golden pollen anthers, unopened buds, lanceolate leaves, sweeping stems, tissue wrap collar, and satin ribbon bow of a 3D-projected lily bouquet.
- **Choreographed entry animation** — words swirl inward from across the canvas to weave the stems, unfurl the leaves, tie the satin ribbon, and bloom each lily in sequence before settling into a gentle living breeze.
- **Optical magnifying loupe** — toggle the crystal lens (`L`) or scroll/pinch to zoom right onto any petal and read crisp, razor-sharp vector typography up close.
- **Three curated palettes** — switch effortlessly between **Stargazer**, **Moonlit Ivory**, and **Parchment** (`T`).
- **Interactive touches** — cursor parallax, ambient drifting stardust, and tap/click ripples that send rising `"I Love You"` whispers drifting from the bloom.
- **Personalize & share** — click **Note** to change the dedication, line, or repeated bouquet text and copy a ready-to-share URL.

## Files

```text
.
├── index.html       # Semantic HTML shell, Google Fonts, minimal controls
├── styles.css       # Design system, themes, grain overlay, responsive layout
├── js/
│   ├── themes.js    # Botanical palettes (Stargazer, Moonlit Ivory, Parchment)
│   ├── geometry.js  # Parametric 3D lily bouquet & typography particle generator
│   ├── renderer.js  # High-DPI Canvas renderer, entry choreography, loupe & sway
│   └── app.js       # Controls, gestures, URL params, and reveal sequence
└── README.md
```

## Running Locally

Zero dependencies or build steps required. Simply open `index.html` in any modern browser, or serve it locally:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## URL Personalization

You can customize the bouquet directly via query parameters:

```text
?to=Ananya&title=For+the+light+in+your+eyes&phrase=I+Love+You&theme=ivory
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `to` | `For You` | Small eyebrow dedication |
| `title` | `In every petal, always` | Poetic headline |
| `phrase` | `I Love You` | Text woven into every petal, leaf, stem & ribbon |
| `theme` | `stargazer` | `stargazer`, `ivory`, or `parchment` |

## Keyboard Shortcuts

- `R` — Replay entry animation
- `L` — Toggle magnifying loupe
- `T` — Switch color palette
- `0` — Reset zoom and pan
- `Esc` — Close personalization panel or loupe

## Deploying

Push the repository to GitHub and enable **GitHub Pages** from the `main` branch root — it works out of the box with no build configuration.
