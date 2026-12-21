# Rad Lines (Plotter Edition)

Fork of [msurguy/rad-lines](https://github.com/msurguy/rad-lines) enhanced for physical pen plotting, formula analysis, multi-pen layered SVGs, and step-by-step animation export.

## Added Features

- **Formula Plots vs Iteration**: Interactive live charts (`Separate`, `Overlay (0-1)`, and `XY Path` trajectory) plotting Scale, Rotation, X/Y Position, Radius, and Pen Layer across every iteration `i`, synchronized with step-by-step scrubbing.
- **Real Physical Units (cm) & ISO Paper Templates**: Canvas sizing in real centimeters up to `200 cm` (slider) / `500 cm` (numeric input) with ISO `A0–A7`, `B3–B5`, `C4–C5`, Square, and US Letter/Tabloid presets, Portrait/Landscape orientation, Fit / `1:1` zoom, and an optional non-exported `1 cm` visual grid.
- **True Physical Pen Nib Scaling**: Pen widths are configured in millimeters (`mm`) and rendered/exported proportionally to the physical `cm` paper size (`width="...cm" height="...cm" viewBox="0 0 w h"`).
- **Multi-Pen & Layered Plotter SVG Export**: Define multiple pens with custom name, color, and nib thickness (`mm`), switch pens between iterations via `Cycle every K`, `Equal bands`, `Custom ranges`, or a `Pen Formula`, and export either a single Inkscape/AxiDraw layered SVG (`inkscape:groupmode="layer"`) or separate SVGs per pen layer.
- **Step-by-Step Playback & Animation Export**: Scrub or animate iterations step-by-step (`Cumulative` or `Single step`, configurable FPS, loop, keyboard shortcuts `Space` / `←` / `→`) and export animations as **Animated GIF**, **WebM Video**, or **Animated SVG**.

## Build Setup

```bash
# install dependencies
npm install

# serve with hot reload
npm run dev

# build for production (outputs to docs/)
npm run build

# preview production build
npm run serve
```

## Credits

Original Rad Lines created by [Maks Surguy (@msurguy)](https://github.com/msurguy/rad-lines).
