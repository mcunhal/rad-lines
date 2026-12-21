# Rad Lines (Plotter Edition)

Fork of [msurguy/rad-lines](https://github.com/msurguy/rad-lines) expanded into a full multi-algorithm pen-plotter studio with real physical units (`cm` / `mm`), ISO paper templates, multi-pen layered SVGs, formula plotting, hidden-line occlusion, and step-by-step animation export.

## Core Studio Features

- **Formula Plots vs. Iteration**: Interactive live D3 charts (`Separate`, `Overlay (0-1)`, and `XY Path` trajectory) plotting Scale, Rotation, X/Y Position, Radius, and Pen Layer across iterations, synchronized with step-by-step scrubbing.
- **Real Physical Units (cm) & ISO Paper Templates**: Canvas sizing in real centimeters up to `200 cm` (slider) / `500 cm` (numeric input) with ISO `A0–A7`, `B3–B5`, `C4–C5`, Square, and US Letter/Tabloid presets, Portrait/Landscape orientation, Fit / `1:1` zoom, and an optional non-exported `1 cm` visual grid.
- **True Physical Pen Nib Scaling**: Pen widths are configured in millimeters (`mm`) and rendered/exported proportionally to the physical `cm` paper size (`width="...cm" height="...cm" viewBox="0 0 w h"`).
- **Multi-Pen & Layered Plotter SVG Export**: Define multiple pens with custom name, color, and nib thickness (`mm`), switch pens between iterations via `Cycle every K`, `Equal bands`, `Custom ranges`, or a `Pen Formula`, and export either a single Inkscape/AxiDraw layered SVG (`inkscape:groupmode="layer"`) or separate SVGs per pen layer.
- **Step-by-Step Playback & Animation Export**: Scrub or animate iterations step-by-step (`Cumulative` or `Single step`, configurable FPS, loop, keyboard shortcuts `Space` / `←` / `→`) and export animations as **Animated GIF**, **WebM Video**, or **Animated SVG**.
- **Hidden-Line Occlusion (Universal Plotter Post-Processor)**: Exact 2D vector segment clipping behind overlapping closed shapes (`First on Top` or `Last on Top`) for pure-stroke 3D stacking effects without fill.
- **1D & 2D Discrete Parameter Search Grid**: Sweep one or two algorithm parameters (linear `Range` or custom comma-separated `List`) to lay out an auto-fitted contact sheet or 2D parameter matrix directly on the physical `cm` sheet, with optional plotter cell frames and visual-only axis labels.
- **Unbound Iteration Limits + Memory/Compute Safeguard**: Numeric slider inputs accept arbitrary values above slider drag ranges, guarded by a live vertex/path/time-budget safeguard (`250k` vertices / `6k` paths / `3.5s`) that caps output cleanly with a banner instead of freezing the browser.
- **Visual Curve Selector & Progressive Web App (PWA)**: Interactive SVG curve picker showing live D3 curve shapes, Roundness/curvature badges, and Fill closure previews; installable in Chrome as a standalone desktop/mobile PWA with offline caching.

## Built-In Generative Algorithms

1. **Rad Lines (Polygons & Formulas)** — Classic formula-driven polygons, randomized radial curves, and custom SVG paths.
2. **Flow Lines (msurguy Vector Field)** — Evenly-spaced Jobard-Lefer vector field streamlines from custom `vx(x, y)` and `vy(x, y)` formulas, curated presets, and a random vector-field formula generator inspired by [msurguy/flow-lines](https://github.com/msurguy/flow-lines).
3. **Superformula & Rose Curves** — Gielis parametric polar superformula (with formula-driven `m`, `n1`, `n2`, `n3`) and Rhodonea rose curves.
4. **Harmonograph & Spirograph** — Damped 4-pendulum harmonographs, hypotrochoids, and epitrochoids split across iterations for multi-pen & step animation.
5. **L-Systems & Fractals** — Hilbert, Peano, Gosper Flowsnake, Heighway Dragon, Koch Snowflake, Sierpinski Arrowhead, Lévy C, Botanical Fern, plus custom axiom & rules editor (`Chunked` or `Nested Generations` mode).
6. **Differential Growth Contours** — Spatial-hash accelerated organic coral & lichen growth rings.
7. **Flow Fields (Curl / Noise / Formula)** — Divergence-free curl noise, Simplex FBM, or custom mathjs angle-formula vector streamlines with minimum-spacing collision avoidance.
8. **Strange Attractors & Chaos** — Lorenz 3D and Aizawa 3D projections (RK4), Clifford, Peter de Jong, and Ikeda maps in `Connected Orbit` or `Micro-Tangent` stroke styles.
9. **Reaction-Diffusion (Gray-Scott)** — Turing pattern PDE simulation (`Coral`, `Mitosis`, `Maze`, `Worms`, `Solitons`) extracted as smoothed Marching Squares isolines.
10. **Truchet, Penrose & Isometric Tilings** — Multi-scale quadtree Truchet arcs, diagonal Truchet mazes, aperiodic Penrose P3 rhombi with matching-rule arcs, and hatched isometric cubes.
11. **Voronoi, Delaunay & TSP Art** — Weighted Lloyd-relaxed Voronoi cells, Delaunay mesh, stipple spirals, and 2-opt uncrossed single-line TSP art, with optional uploaded image brightness density maps.

## Build Setup

```bash
npm install
npm run dev     # local dev server
npm run build   # production build (outputs to docs/)
npm run serve   # preview production build
```

## Credits

Original Rad Lines created by [Maks Surguy (@msurguy)](https://github.com/msurguy/rad-lines).
