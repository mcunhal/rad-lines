export default {
  customShape: `<h6>Custom SVG Path</h6>
    <p>Paste the contents of an SVG path's <code>d=""</code> attribute to use as a base shape (scaled in cm via the Scale Formula).</p>
    <p>Examples:</p>
    <ul class="pl-3">
      <li><code>M-1,-1 L1,-1 L-1,0 L1,0 L-1,1 L1,1</code></li>
      <li><code>M-2,0 S-2,-3 0,0 S2,3 2,-1</code></li>
      <li><code>M0,-2 L0.6,-0.6 L2,-0.6 L0.9,0.3 L1.3,1.8 L0,0.9 L-1.3,1.8 L-0.9,0.3 L-2,-0.6 L-0.6,-0.6 Z</code></li>
    </ul>`,
  width: `<h6>Pen Tip Width (mm)</h6>
    <p>Physical pen nib width in millimeters (e.g. <code>0.2</code>, <code>0.4</code>, <code>0.8</code>, <code>1.0</code>). Rendered and exported at exact physical scale relative to the cm paper size.</p>`,
  operatorsHelp: `<h6>Formula Field (cm / degrees)</h6>
    <p>Available variables at each iteration:</p>
    <p>
      <code>i</code>: iteration index (0 .. n-1)<br>
      <code>n</code>: total quantity<br>
      <code>t</code>: normalized progress (0 .. 1)<br>
      <code>w</code>, <code>h</code>: paper width &amp; height (cm)<br>
      <code>cx</code>, <code>cy</code>: paper center (w/2, h/2)<br>
      <code>p</code>: number of pens
    </p>
    <p>
      Operators: <code>+</code>, <code>-</code>, <code>*</code>, <code>/</code>, <code>%</code>, <code>mod</code><br>
      Math: <code>abs</code>, <code>exp</code>, <code>log</code>, <code>sqrt</code>, <code>ceil</code>, <code>floor</code>, <code>random</code>, <code>round</code><br>
      Trig: <code>sin</code>, <code>cos</code>, <code>tan</code>, <code>atan2</code> · Constants: <code>pi</code>, <code>e</code>
    </p>
    <p>Examples (cm):</p>
    <ul class="pl-3">
      <li>Scale: <code>i * 0.25 + sin(i * 0.5) * 0.4</code></li>
      <li>Rotation: <code>15 * sin(i * pi / 8)</code></li>
      <li>X Pos: <code>cx + cos(i * 0.4) * 2</code></li>
      <li>Y Pos: <code>cy + sin(i * 0.4) * 2</code></li>
    </ul>`,
  penFormulaHelp: `<h6>Pen Index Formula</h6>
    <p>Return a 1-based pen index (<code>1</code> .. <code>p</code>) for iteration <code>i</code>. Values wrap around automatically.</p>
    <p>Examples:</p>
    <ul class="pl-3">
      <li><code>mod(i, p) + 1</code> (alternate every step)</li>
      <li><code>mod(floor(i / 4), p) + 1</code> (groups of 4)</li>
      <li><code>i &lt; n / 2 ? 1 : 2</code> (first half Pen 1, second half Pen 2)</li>
      <li><code>sin(i / 2) &gt; 0 ? 1 : 2</code> (sine-wave pen switching)</li>
    </ul>`,
};
