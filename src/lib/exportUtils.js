import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { getPlotterLayerLabel, getPenStrokeWidthCm, sanitizeLayerSlug } from './pens';

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Builds a plotter-ready Inkscape / AxiDraw layered SVG string in real cm units.
 * Each pen exports to its own `<g inkscape:groupmode="layer" inkscape:label="1-PenName (0.4mm)">`.
 */
export function buildLayeredSvgString({
  width,
  height,
  paperColorEnabled,
  paperColor,
  pens,
  items,
  useRadial,
  metadata = '',
  onlyPenIndex = null,
  includeHiddenPens = false,
  visibleCount = null,
  stepMode = 'cumulative',
}) {
  const activeItems = filterItemsForStep(items, visibleCount, stepMode);
  const translateAttr = useRadial ? ` transform="translate(${width / 2}, ${height / 2})"` : '';

  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="${width}cm" height="${height}cm" viewBox="0 0 ${width} ${height}">`
  );
  if (metadata) {
    lines.push(`  <desc>${escapeXml(metadata)}</desc>`);
  }

  // Leading "%" in layer name marks a non-plotting documentation layer in AxiDraw / Inkscape
  if (paperColorEnabled && paperColor && onlyPenIndex === null) {
    lines.push(
      `  <g id="layer-background" inkscape:groupmode="layer" inkscape:label="% Background">`
    );
    lines.push(
      `    <rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(paperColor)}" stroke="none" />`
    );
    lines.push('  </g>');
  }

  pens.forEach((pen, penIdx) => {
    if (onlyPenIndex !== null && penIdx !== onlyPenIndex) return;
    if (!includeHiddenPens && pen.visible === false) return;

    const penItems = activeItems.filter((it) => it.penIndex === penIdx && it.pathD);
    if (penItems.length === 0) return;

    const layerLabel = getPlotterLayerLabel(pen, penIdx);
    const strokeCm = getPenStrokeWidthCm(pen);
    const layerId = `layer-pen-${penIdx + 1}-${sanitizeLayerSlug(pen.name)}`;

    lines.push(
      `  <g id="${escapeXml(layerId)}" inkscape:groupmode="layer" inkscape:label="${escapeXml(layerLabel)}" data-pen-name="${escapeXml(pen.name)}" data-pen-width-mm="${pen.widthMm}" stroke="${escapeXml(pen.color)}" stroke-width="${strokeCm}" stroke-linecap="round" stroke-linejoin="round" fill="none"${translateAttr}>`
    );

    // Emit paths in iteration order (center-out / i=0..n-1)
    for (const item of penItems) {
      const fillAttr = item.fill && item.fill !== 'none' ? ` fill="${escapeXml(item.fill)}"` : ' fill="none"';
      lines.push(
        `    <path data-iteration="${item.i}" d="${escapeXml(item.pathD)}" stroke="${escapeXml(pen.color)}" stroke-width="${strokeCm}"${fillAttr} />`
      );
    }

    lines.push('  </g>');
  });

  lines.push('</svg>');
  return lines.join('\n');
}

export function downloadLayeredSvg(options, filename) {
  const svgStr = buildLayeredSvgString(options);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, filename || `rad-lines-${Date.now()}.svg`);
}

export function downloadSinglePenSvg(options, penIndex) {
  const pen = options.pens[penIndex];
  if (!pen) return;
  const slug = sanitizeLayerSlug(pen.name);
  const filename = `rad-lines-L${penIndex + 1}-${slug}-${pen.widthMm}mm-${Date.now()}.svg`;
  downloadLayeredSvg({ ...options, onlyPenIndex: penIndex, includeHiddenPens: true }, filename);
}

/**
 * Filter iterations according to the step-by-step scrubber state.
 */
export function filterItemsForStep(items, visibleCount, stepMode = 'cumulative') {
  if (!Array.isArray(items) || items.length === 0) return [];
  const total = items.length;
  const count = visibleCount === null || visibleCount === undefined
    ? total
    : Math.max(0, Math.min(total, Math.floor(visibleCount)));

  if (count === 0) return [];
  if (stepMode === 'single') {
    const target = items[count - 1];
    return target ? [target] : [];
  }
  return items.slice(0, count);
}

/**
 * Builds a standalone animated SVG that reveals iterations step-by-step using CSS keyframes.
 */
export function buildAnimatedSvgString({
  width,
  height,
  paperColorEnabled,
  paperColor,
  pens,
  items,
  useRadial,
  fps = 10,
  stepMode = 'cumulative',
  holdSeconds = 1.0,
}) {
  const safeFps = Math.max(1, Math.min(60, Number(fps) || 10));
  const totalSteps = Math.max(1, items.length);
  const stepDur = 1 / safeFps;
  const activeDur = totalSteps * stepDur;
  const totalDur = activeDur + Math.max(0.2, holdSeconds);
  const translateAttr = useRadial ? ` transform="translate(${width / 2}, ${height / 2})"` : '';

  const keyframes = [];
  items.forEach((item, idx) => {
    const startPct = ((idx * stepDur) / totalDur) * 100;
    const endPct = (((idx + 1) * stepDur) / totalDur) * 100;
    const beforePct = Math.max(0, startPct - 0.001);

    if (stepMode === 'single') {
      const afterPct = Math.min(100, endPct + 0.001);
      keyframes.push(
        `@keyframes rl-step-${idx} { 0%, ${beforePct.toFixed(4)}% { opacity: 0; } ${startPct.toFixed(4)}%, ${endPct.toFixed(4)}% { opacity: 1; } ${afterPct.toFixed(4)}%, 100% { opacity: 0; } }`
      );
    } else {
      keyframes.push(
        `@keyframes rl-step-${idx} { 0%, ${beforePct.toFixed(4)}% { opacity: 0; } ${startPct.toFixed(4)}%, 100% { opacity: 1; } }`
      );
    }
    keyframes.push(
      `.rl-i-${idx} { opacity: 0; animation: rl-step-${idx} ${totalDur.toFixed(3)}s linear infinite; }`
    );
  });

  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="${width}cm" height="${height}cm" viewBox="0 0 ${width} ${height}">`
  );
  lines.push('  <style>');
  lines.push(keyframes.map((k) => `    ${k}`).join('\n'));
  lines.push('  </style>');

  const bgFill = paperColorEnabled && paperColor ? paperColor : '#ffffff';
  lines.push(
    `  <rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(bgFill)}" stroke="none" />`
  );

  pens.forEach((pen, penIdx) => {
    if (pen.visible === false) return;
    const penItems = items.filter((it) => it.penIndex === penIdx && it.pathD);
    if (penItems.length === 0) return;

    const strokeCm = getPenStrokeWidthCm(pen);
    const layerLabel = getPlotterLayerLabel(pen, penIdx);
    lines.push(
      `  <g inkscape:groupmode="layer" inkscape:label="${escapeXml(layerLabel)}" stroke="${escapeXml(pen.color)}" stroke-width="${strokeCm}" stroke-linecap="round" stroke-linejoin="round" fill="none"${translateAttr}>`
    );
    for (const item of penItems) {
      const fillAttr = item.fill && item.fill !== 'none' ? ` fill="${escapeXml(item.fill)}"` : ' fill="none"';
      lines.push(
        `    <path class="rl-i-${item.i}" d="${escapeXml(item.pathD)}" stroke="${escapeXml(pen.color)}" stroke-width="${strokeCm}"${fillAttr} />`
      );
    }
    lines.push('  </g>');
  });

  lines.push('</svg>');
  return lines.join('\n');
}

export function downloadAnimatedSvg(options) {
  const svgStr = buildAnimatedSvgString(options);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `rad-lines-animated-${Date.now()}.svg`);
}

/**
 * Compute pixel dimensions for canvas export preserving the exact cm aspect ratio.
 */
export function computeExportCanvasSize(widthCm, heightCm, maxEdgePx = 800) {
  const aspect = widthCm / Math.max(0.01, heightCm);
  let w, h;
  if (aspect >= 1) {
    w = maxEdgePx;
    h = Math.max(2, Math.round(maxEdgePx / aspect));
  } else {
    h = maxEdgePx;
    w = Math.max(2, Math.round(maxEdgePx * aspect));
  }
  // Ensure even dimensions for video codecs
  w = w % 2 === 0 ? w : w + 1;
  h = h % 2 === 0 ? h : h + 1;
  return { widthPx: w, heightPx: h };
}

/**
 * Renders a specific iteration step onto a 2D canvas using exact cm-to-pixel scaling
 * so pen thicknesses match paper size accurately.
 */
export function renderStepToCanvas(ctx, widthPx, heightPx, {
  widthCm,
  heightCm,
  paperColorEnabled,
  paperColor,
  items,
  useRadial,
  fillEnabled,
  stepCount,
  stepMode = 'cumulative',
  highlightLatest = false,
}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = paperColorEnabled && paperColor ? paperColor : '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const scaleX = widthPx / widthCm;
  const scaleY = heightPx / heightCm;
  ctx.scale(scaleX, scaleY);

  if (useRadial) {
    ctx.translate(widthCm / 2, heightCm / 2);
  }

  const activeItems = filterItemsForStep(items, stepCount, stepMode).filter(
    (it) => it.penVisible !== false && it.pathD
  );

  // When fills are enabled, draw outer-to-inner (reverse) so inner polygons stay visible
  const ordered = fillEnabled ? [...activeItems].reverse() : activeItems;
  const latestI = activeItems.length > 0 ? activeItems[activeItems.length - 1].i : -1;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const item of ordered) {
    const path = new Path2D(item.pathD);
    if (item.fill && item.fill !== 'none') {
      ctx.fillStyle = item.fill;
      ctx.fill(path);
    }
    const isLatest = highlightLatest && item.i === latestI;
    ctx.strokeStyle = item.penColor;
    // Keep stroke readable at low export resolutions while honoring real proportions
    const minVisibleCm = 0.6 / Math.max(scaleX, scaleY);
    ctx.lineWidth = Math.max(minVisibleCm, item.penWidthCm * (isLatest ? 1.8 : 1));
    ctx.stroke(path);
  }

  ctx.restore();
}

/**
 * Export step-by-step animation as an Animated GIF using gifenc.
 */
export async function exportAnimatedGif(options, onProgress = () => {}) {
  const {
    widthCm,
    heightCm,
    items,
    fps = 10,
    maxEdgePx = 720,
    holdFrames = 10,
  } = options;

  const { widthPx, heightPx } = computeExportCanvasSize(widthCm, heightCm, maxEdgePx);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const gif = GIFEncoder();
  const safeFps = Math.max(1, Math.min(50, Number(fps) || 10));
  const delayMs = Math.round(1000 / safeFps);
  const totalSteps = Math.max(1, items.length);

  for (let step = 1; step <= totalSteps; step++) {
    renderStepToCanvas(ctx, widthPx, heightPx, {
      ...options,
      stepCount: step,
    });

    const imageData = ctx.getImageData(0, 0, widthPx, heightPx);
    const palette = quantize(imageData.data, 128);
    const index = applyPalette(imageData.data, palette);

    const isLast = step === totalSteps;
    const frameDelay = isLast ? delayMs * Math.max(1, holdFrames) : delayMs;

    gif.writeFrame(index, widthPx, heightPx, {
      palette,
      delay: frameDelay,
      repeat: 0,
    });

    onProgress(step, totalSteps);
    // Yield to browser so progress UI paints smoothly
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  const blob = new Blob([bytes], { type: 'image/gif' });
  triggerBlobDownload(blob, `rad-lines-animation-${Date.now()}.gif`);
}

/**
 * Export step-by-step animation as a WebM video using MediaRecorder.
 */
export async function exportWebmVideo(options, onProgress = () => {}) {
  const {
    widthCm,
    heightCm,
    items,
    fps = 12,
    maxEdgePx = 1080,
    holdSeconds = 1.0,
  } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder API is not supported in this browser. Try GIF or Animated SVG export.');
  }

  const mimeCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  if (!mimeType) {
    throw new Error('No supported WebM codec found in this browser. Try GIF or Animated SVG export.');
  }

  const { widthPx, heightPx } = computeExportCanvasSize(widthCm, heightCm, maxEdgePx);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  const safeFps = Math.max(1, Math.min(60, Number(fps) || 12));
  const frameIntervalMs = 1000 / safeFps;
  const stream = canvas.captureStream(safeFps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  });

  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve;
  });

  recorder.start();

  const totalSteps = Math.max(1, items.length);
  for (let step = 1; step <= totalSteps; step++) {
    renderStepToCanvas(ctx, widthPx, heightPx, {
      ...options,
      stepCount: step,
    });
    onProgress(step, totalSteps);
    await new Promise((resolve) => setTimeout(resolve, frameIntervalMs));
  }

  // Hold final frame so viewer can see finished artwork
  await new Promise((resolve) => setTimeout(resolve, Math.max(200, holdSeconds * 1000)));
  recorder.stop();
  await stopped;

  const blob = new Blob(chunks, { type: mimeType });
  triggerBlobDownload(blob, `rad-lines-animation-${Date.now()}.webm`);
}
