# Aditya Kanade — V9 Interactive 3D & WebGL Portfolio

An agency-grade upgrade of Aditya Kanade's portfolio preserving his exact navy & gold palette, typography, portrait, projects, skills, YouTube uploads, Mechmatrix experience, education, and contact details.

## Tech & Motion Stack
- **GSAP 3.15.1 + ScrollTrigger** — split-line hero reveal, scroll-exit parallax, title mask reveals, KPI counters, magnetic buttons, staggered 3D card entrances, and scrubbed deck depth glide.
- **Three.js 0.160.0 + WebGL** — persistent full-viewport 3D scene with a scroll-choreographed wireframe torus-knot & crystal core, orbiting satellites, and 1,500 custom GLSL bokeh data particles.
- **Lenis 1.3.32** — silky window-level smooth scrolling synchronized with GSAP's ticker and ScrollTrigger.
- **GLSL Shaders** — domain-warped FBM fluid aurora backdrop reacting to cursor and scroll velocity, plus interactive WebGL liquid ripple & chromatic RGB aberration distortion on project covers (with an automatic SVG `<feDisplacementMap>` liquid fallback when opened directly via `file://`).
- **SVG Animations** — geometric `AK` brand monogram, preloader progress ring, external portrait orbital telemetry rings, animated skill vector icons, circuit photon pulses, and scroll progress ring.
- **2D Canvas FX** — velocity-reactive cursor ribbon trail, click shockwave rings & sparks, interactive harmonic hero data wave, and skills node-link constellation graph.
- **CSS 3D Transforms** — dramatic perspective menu swing, holographic 3D parallax portrait stage, mouse-tracked 3D tilt cards with dynamic specular glare, 3D perspective project deck, isometric storefront mockup, and vanishing-point contact floor grid.

## Usage
- **Best experience (full WebGL GLSL image distortion):** serve the folder locally (e.g. `npx serve .` or VS Code Live Server) or deploy to GitHub Pages / Netlify / Vercel.
- **Direct open:** opening `index.html` locally also works cleanly with automatic SVG liquid distortion fallback.
- **Accessibility:** includes an `FX ON / OFF` toggle in the header and full `prefers-reduced-motion` support.
