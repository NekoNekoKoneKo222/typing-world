/**
 * Procedural 16-bit SNES/GBA-era RPG Scene Renderers.
 * Draws onto a low-resolution integer pixel buffer (height ~216px) so every tile,
 * roofline, cobblestone, water droplet, tree leaf, and sprite shares one crisp pixel grid.
 */

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draws a classic 16-bit dither band transition between two horizontal colors */
function drawDitherBand(
  ctx: CanvasRenderingContext2D,
  y: number,
  w: number,
  colorA: string,
  colorB: string,
): void {
  const iy = Math.round(y);
  ctx.fillStyle = colorA;
  ctx.fillRect(0, iy, w, 2);
  ctx.fillStyle = colorB;
  for (let x = 0; x < w; x += 2) {
    ctx.fillRect(x, iy, 1, 1);
    ctx.fillRect(x + 1, iy + 1, 1, 1);
  }
}

function drawPixelCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const s = scale;
  // Shadow underside
  px(ctx, x - 12 * s, y + 2 * s, 26 * s, 4 * s, '#bae6fd');
  // Main bright body
  px(ctx, x - 14 * s, y, 28 * s, 4 * s, '#f0f9ff');
  px(ctx, x - 10 * s, y - 4 * s, 20 * s, 5 * s, '#ffffff');
  px(ctx, x - 5 * s, y - 7 * s, 11 * s, 4 * s, '#ffffff');
  px(ctx, x + 4 * s, y - 5 * s, 7 * s, 3 * s, '#f8fafc');
}

function drawPixelTree(ctx: CanvasRenderingContext2D, cx: number, baseY: number, size: number): void {
  const x = Math.round(cx);
  const y = Math.round(baseY);
  const r = Math.round(size);

  // Ground shadow
  px(ctx, x - r + 1, y - 1, r * 2 - 2, 3, 'rgba(15, 23, 42, 0.25)');

  // Trunk
  px(ctx, x - 3, y - r, 6, r, '#5c3317');
  px(ctx, x - 2, y - r, 2, r, '#7c4a2d');
  px(ctx, x + 2, y - r, 1, r, '#3e210e');

  // Foliage clusters (dark base, mid green, sunlit lime highlights)
  const topY = y - r - Math.round(r * 0.9);
  px(ctx, x - r, topY + 4, r * 2, r, '#14532d');
  px(ctx, x - r + 2, topY + 1, r * 2 - 4, r + 2, '#166534');
  px(ctx, x - r + 4, topY - 2, r * 2 - 8, r, '#15803d');

  // Leafy canopy puffs
  px(ctx, x - r + 2, topY + 2, Math.round(r * 0.9), Math.round(r * 0.6), '#22c55e');
  px(ctx, x - 2, topY - 1, Math.round(r * 0.8), Math.round(r * 0.55), '#22c55e');
  px(ctx, x + 2, topY + 3, Math.round(r * 0.7), Math.round(r * 0.5), '#16a34a');

  // Sunlit top pixel highlights
  px(ctx, x - r + 4, topY + 1, 5, 2, '#4ade80');
  px(ctx, x - 1, topY - 1, 6, 2, '#86efac');
  px(ctx, x + 4, topY + 2, 3, 2, '#4ade80');
}

function drawCottage(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  roofColor: string,
  roofDark: string,
  roofLight: string,
  hasAwning: boolean,
  hasChimney: boolean,
  elapsed: number,
): void {
  const ix = Math.round(x);
  const iy = Math.round(groundY - h);

  // Chimney with animated rising pixel smoke
  if (hasChimney) {
    const chX = ix + w - 11;
    const chY = iy - 14;
    px(ctx, chX, chY, 7, 14, '#78716c');
    px(ctx, chX + 1, chY, 2, 12, '#a8a29e');
    px(ctx, chX - 1, chY - 2, 9, 2, '#57534e');
    // Rising smoke puffs
    for (let i = 0; i < 3; i++) {
      const phase = (elapsed * 0.7 + i * 0.33) % 1;
      const sx = chX + 2 + Math.sin(phase * 5 + i) * 3;
      const sy = chY - 4 - phase * 14;
      const sz = phase < 0.5 ? 2 : 3;
      ctx.globalAlpha = (1 - phase) * 0.7;
      px(ctx, sx, sy, sz, sz, '#f1f5f9');
    }
    ctx.globalAlpha = 1;
  }

  // Stone foundation
  px(ctx, ix, groundY - 6, w, 6, '#64748b');
  px(ctx, ix, groundY - 6, w, 1, '#94a3b8');

  // Cream plaster wall
  px(ctx, ix + 1, iy + 12, w - 2, h - 18, '#fef3c7');
  px(ctx, ix + 1, iy + 12, w - 2, 3, '#fde68a'); // eave shadow

  // Half-timbered medieval wood beams
  px(ctx, ix + 1, iy + 12, 2, h - 18, '#5c3317');
  px(ctx, ix + w - 3, iy + 12, 2, h - 18, '#5c3317');
  px(ctx, ix + Math.floor(w / 2) - 1, iy + 12, 2, h - 18, '#5c3317');
  px(ctx, ix + 1, iy + Math.floor(h * 0.52), w - 2, 2, '#5c3317');

  // Pitched shingle roof (stepped pyramid)
  const roofH = 16;
  for (let row = 0; row < roofH; row++) {
    const inset = Math.floor(((roofH - 1 - row) / roofH) * (w * 0.36));
    const rx = ix - 3 + inset;
    const rw = w + 6 - inset * 2;
    const ry = iy - 3 + row;
    px(ctx, rx, ry, rw, 1, row % 3 === 0 ? roofDark : roofColor);
    if (row % 3 === 1 && rw > 6) {
      px(ctx, rx + 2, ry, rw - 6, 1, roofLight);
    }
  }
  // Roof ridge trim
  px(ctx, ix + Math.floor(w * 0.36) - 3, iy - 4, w + 6 - Math.floor(w * 0.36) * 2, 2, '#fde047');

  // Arched wooden door
  const doorW = 10;
  const doorH = 14;
  const doorX = ix + Math.floor(w * 0.22);
  const doorY = groundY - doorH;
  px(ctx, doorX - 1, doorY - 1, doorW + 2, doorH + 1, '#3e210e');
  px(ctx, doorX, doorY, doorW, doorH, '#7c4a2d');
  px(ctx, doorX + 2, doorY + 1, 2, doorH - 2, '#92400e');
  px(ctx, doorX + 6, doorY + 1, 2, doorH - 2, '#92400e');
  px(ctx, doorX + doorW - 3, doorY + 7, 2, 2, '#fde047'); // brass knob

  // Glowing warm window with wood crossbars & flower box
  const winX = ix + Math.floor(w * 0.6);
  const winY = groundY - 19;
  px(ctx, winX - 1, winY - 1, 12, 11, '#3e210e');
  px(ctx, winX, winY, 10, 9, '#fef08a');
  px(ctx, winX + 1, winY + 1, 3, 3, '#ffffff');
  px(ctx, winX + 4, winY, 2, 9, '#5c3317');
  px(ctx, winX, winY + 4, 10, 1, '#5c3317');
  // Window flower box
  px(ctx, winX - 1, winY + 9, 12, 3, '#78350f');
  px(ctx, winX, winY + 8, 2, 2, '#ef4444');
  px(ctx, winX + 3, winY + 7, 2, 2, '#fde047');
  px(ctx, winX + 6, winY + 8, 2, 2, '#38bdf8');
  px(ctx, winX + 8, winY + 8, 2, 2, '#4ade80');

  // Optional red-and-white striped market awning
  if (hasAwning) {
    const awY = groundY - 16;
    for (let sx = 0; sx < w - 6; sx += 4) {
      px(ctx, ix + 3 + sx, awY, 2, 5, '#dc2626');
      px(ctx, ix + 5 + sx, awY, 2, 5, '#f8fafc');
    }
    px(ctx, ix + 3, awY + 5, w - 6, 1, '#7f1d1d');
  }
}

function drawClockTower(ctx: CanvasRenderingContext2D, x: number, groundY: number, elapsed: number): void {
  const ix = Math.round(x);
  const tw = 28;
  const th = 68;
  const topY = groundY - th;

  // Stone tower body
  px(ctx, ix, topY + 14, tw, th - 14, '#94a3b8');
  px(ctx, ix, topY + 14, 3, th - 14, '#cbd5e1'); // left highlight
  px(ctx, ix + tw - 4, topY + 14, 4, th - 14, '#64748b'); // right shadow
  // Stone brick seams
  for (let by = topY + 18; by < groundY - 4; by += 6) {
    px(ctx, ix + 2, by, tw - 4, 1, '#64748b');
    px(ctx, ix + ((by % 12 === 0) ? 9 : 16), by, 1, 6, '#64748b');
  }

  // Pointed blue-slate spire roof
  for (let row = 0; row < 18; row++) {
    const rw = Math.max(2, Math.floor((row / 17) * (tw + 6)));
    const rx = ix + Math.floor(tw / 2) - Math.floor(rw / 2);
    px(ctx, rx, topY - 4 + row, rw, 1, row % 3 === 0 ? '#1e3a8a' : '#2563eb');
    if (rw > 4) px(ctx, rx + 1, topY - 4 + row, 2, 1, '#60a5fa');
  }

  // Fluttering pennant flag at top
  const wave = Math.round(Math.sin(elapsed * 5) * 1.5);
  px(ctx, ix + Math.floor(tw / 2), topY - 12, 1, 9, '#fde047');
  px(ctx, ix + Math.floor(tw / 2) + 1, topY - 12, 5, 3, '#ef4444');
  px(ctx, ix + Math.floor(tw / 2) + 6, topY - 11 + wave, 4, 2, '#f87171');

  // Golden clock face
  const cx = ix + Math.floor(tw / 2);
  const cy = topY + 26;
  px(ctx, cx - 6, cy - 6, 12, 12, '#d97706');
  px(ctx, cx - 5, cy - 5, 10, 10, '#fef9c3');
  px(ctx, cx, cy - 4, 1, 4, '#1e293b'); // minute hand
  px(ctx, cx, cy, 3, 1, '#1e293b'); // hour hand
  px(ctx, cx, cy, 1, 1, '#dc2626');

  // Arched bell window
  px(ctx, cx - 4, groundY - 22, 8, 12, '#1e293b');
  px(ctx, cx - 3, groundY - 21, 6, 10, '#334155');
  px(ctx, cx - 2, groundY - 19, 4, 5, '#fde047'); // golden bell
}

function drawFountain(ctx: CanvasRenderingContext2D, cx: number, baseY: number, elapsed: number): void {
  const x = Math.round(cx);
  const y = Math.round(baseY);

  // Outer plaza shadow
  px(ctx, x - 24, y + 1, 48, 4, 'rgba(15, 23, 42, 0.25)');

  // Outer carved stone basin
  px(ctx, x - 22, y - 6, 44, 8, '#64748b');
  px(ctx, x - 23, y - 8, 46, 3, '#cbd5e1');
  px(ctx, x - 22, y - 5, 44, 1, '#475569');

  // Animated water basin surface
  px(ctx, x - 19, y - 7, 38, 3, '#0284c7');
  px(ctx, x - 17, y - 7, 34, 2, '#38bdf8');
  const rippleShift = Math.floor(elapsed * 8) % 6;
  for (let rx = -15 + rippleShift; rx < 15; rx += 6) {
    px(ctx, x + rx, y - 7, 3, 1, '#bae6fd');
  }

  // Central stone pillar & upper bowl
  px(ctx, x - 4, y - 18, 8, 12, '#94a3b8');
  px(ctx, x - 3, y - 18, 2, 11, '#e2e8f0');
  px(ctx, x - 11, y - 20, 22, 4, '#cbd5e1');
  px(ctx, x - 10, y - 17, 20, 2, '#64748b');
  px(ctx, x - 9, y - 20, 18, 1, '#38bdf8');

  // Top spout
  px(ctx, x - 2, y - 26, 4, 6, '#94a3b8');
  px(ctx, x - 1, y - 26, 1, 6, '#f1f5f9');

  // Bubbling animated water jet & arching droplets
  const jetH = 6 + Math.round(Math.sin(elapsed * 12) * 1.5);
  px(ctx, x - 1, y - 26 - jetH, 2, jetH, '#7dd3fc');
  px(ctx, x, y - 26 - jetH, 1, Math.max(2, jetH - 2), '#ffffff');

  // Water arcs falling into upper bowl & main basin
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const t = (elapsed * 2.2 + i * 0.25) % 1;
      const dx = side * (3 + t * 13);
      const dy = -28 - Math.sin(t * Math.PI) * 7 + t * 21;
      px(ctx, x + dx, y + dy, 2, 2, t > 0.7 ? '#ffffff' : '#bae6fd');
    }
    // Splash foam in basin
    const splash = Math.floor(elapsed * 10 + (side > 0 ? 2 : 0)) % 3;
    if (splash === 0) {
      px(ctx, x + side * 14, y - 8, 2, 1, '#ffffff');
    }
  }
}

function drawFestivalBunting(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  elapsed: number,
): void {
  const colors = ['#ef4444', '#fde047', '#38bdf8', '#34d399', '#f472b6'];
  const steps = Math.max(6, Math.floor(Math.abs(x2 - x1) / 7));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rx = x1 + (x2 - x1) * t;
    const sag = Math.sin(t * Math.PI) * 8;
    const sway = Math.sin(elapsed * 3.2 + i * 0.7) * 1.2;
    const ry = y1 + (y2 - y1) * t + sag;
    // Rope pixel
    px(ctx, rx, ry, 2, 1, '#475569');
    if (i > 0 && i < steps) {
      const col = colors[i % colors.length];
      px(ctx, rx - 1, ry + 1, 3, 2, col);
      px(ctx, rx + sway * 0.5, ry + 3, 2, 2, col);
    }
  }
}

/**
 * Renders the full 16-bit Pixel-Art Medieval RPG Village Square ("はじまりの街").
 */
export function renderTownScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const horizonY = Math.round(h * 0.48);
  const plazaTopY = Math.round(h * 0.56);

  // 1. Stepped 16-bit Sky Gradient with Pixel Dithering (full coverage down to plazaTopY)
  const skyBands = [
    { y: 0, h: Math.round(h * 0.14), c: '#1d4ed8' },
    { y: Math.round(h * 0.14), h: Math.round(h * 0.14), c: '#2563eb' },
    { y: Math.round(h * 0.28), h: Math.round(h * 0.12), c: '#38bdf8' },
    { y: Math.round(h * 0.40), h: Math.max(20, plazaTopY - Math.round(h * 0.40) + 4), c: '#7dd3fc' },
  ];
  for (let i = 0; i < skyBands.length; i++) {
    px(ctx, 0, skyBands[i].y, w, skyBands[i].h + 2, skyBands[i].c);
    if (i > 0) {
      drawDitherBand(ctx, skyBands[i].y - 1, w, skyBands[i - 1].c, skyBands[i].c);
    }
  }

  // Warm pixel-circle sun in upper right
  const sunX = Math.round(w * 0.82);
  const sunY = Math.round(h * 0.14);
  px(ctx, sunX - 8, sunY - 6, 16, 12, 'rgba(254, 240, 138, 0.25)');
  px(ctx, sunX - 6, sunY - 8, 12, 16, 'rgba(254, 240, 138, 0.25)');
  px(ctx, sunX - 5, sunY - 4, 10, 8, '#fef08a');
  px(ctx, sunX - 4, sunY - 5, 8, 10, '#fef08a');
  px(ctx, sunX - 3, sunY - 3, 6, 6, '#ffffff');

  // 2. Drifting 16-bit Pixel Clouds
  const cloudWrap = w + 80;
  drawPixelCloud(ctx, ((elapsed * 5 + 30) % cloudWrap) - 40, h * 0.12, 1.1);
  drawPixelCloud(ctx, ((elapsed * 3.5 + w * 0.45) % cloudWrap) - 40, h * 0.20, 0.9);
  drawPixelCloud(ctx, ((elapsed * 6.2 + w * 0.78) % cloudWrap) - 40, h * 0.09, 0.8);

  // 3. Distant Rolling Mountains & Fantasy Castle Silhouette
  for (let x = 0; x < w; x += 2) {
    const m1 = Math.sin(x * 0.022 + 0.5) * 12 + Math.cos(x * 0.045) * 5;
    const my1 = Math.round(horizonY - 10 - m1);
    px(ctx, x, my1, 2, plazaTopY - my1 + 2, '#3b82f6');
    px(ctx, x, my1, 2, 2, '#60a5fa');
  }
  // Distant castle spire anchored solidly on central mountain ridge
  const castleX = Math.round(w * 0.5);
  const castleY = horizonY - 18;
  px(ctx, castleX - 8, castleY, 16, plazaTopY - castleY, '#475569');
  px(ctx, castleX - 10, castleY - 4, 5, plazaTopY - castleY + 4, '#64748b');
  px(ctx, castleX + 5, castleY - 4, 5, plazaTopY - castleY + 4, '#64748b');
  px(ctx, castleX - 3, castleY - 9, 6, plazaTopY - castleY + 9, '#64748b');
  px(ctx, castleX - 9, castleY - 7, 3, 3, '#2563eb');
  px(ctx, castleX + 6, castleY - 7, 3, 3, '#2563eb');
  px(ctx, castleX - 2, castleY - 13, 4, 4, '#2563eb');
  px(ctx, castleX - 1, castleY - 15, 2, 2, '#60a5fa');

  // Closer emerald hills
  for (let x = 0; x < w; x += 2) {
    const hill = Math.sin(x * 0.03 + 2.1) * 7 + Math.cos(x * 0.015) * 4;
    const hy = Math.round(plazaTopY - 12 - hill);
    px(ctx, x, hy, 2, plazaTopY - hy + 4, '#15803d');
    px(ctx, x, hy, 2, 2, '#22c55e');
  }

  // 4. Grassy Village Strip & Cozy Wooden Fence
  px(ctx, 0, plazaTopY - 8, w, 12, '#16a34a');
  px(ctx, 0, plazaTopY - 8, w, 2, '#4ade80');
  for (let fx = 4; fx < w; fx += 8) {
    px(ctx, fx, plazaTopY - 7, 2, 7, '#78350f');
    px(ctx, fx, plazaTopY - 7, 1, 7, '#92400e');
  }
  px(ctx, 0, plazaTopY - 5, w, 1, '#92400e');
  px(ctx, 0, plazaTopY - 2, w, 1, '#78350f');

  // 5. Cozy Medieval Buildings & Trees framing the square
  const centerX = Math.round(w * 0.5);
  const leftAnchor = Math.max(8, centerX - 155);
  const rightAnchor = Math.min(w - 64, centerX + 95);

  // Back trees
  drawPixelTree(ctx, leftAnchor - 10, plazaTopY + 2, 16);
  drawPixelTree(ctx, centerX - 66, plazaTopY + 1, 14);
  drawPixelTree(ctx, centerX + 66, plazaTopY + 1, 14);
  drawPixelTree(ctx, rightAnchor + 56, plazaTopY + 2, 16);

  // Left: Red-roofed Guild / Dojo Hall
  drawCottage(
    ctx,
    leftAnchor,
    plazaTopY + 3,
    58,
    46,
    '#dc2626',
    '#991b1b',
    '#f87171',
    false,
    true,
    elapsed,
  );

  // Mid-Left: Cozy Teal-roofed Item Shop with Striped Awning
  if (w >= 260) {
    drawCottage(
      ctx,
      centerX - 96,
      plazaTopY + 4,
      46,
      38,
      '#0d9488',
      '#115e59',
      '#2dd4bf',
      true,
      false,
      elapsed,
    );
  }

  // Mid-Right: Warm Amber Cottage
  if (w >= 260) {
    drawCottage(
      ctx,
      centerX + 52,
      plazaTopY + 4,
      48,
      40,
      '#d97706',
      '#92400e',
      '#fbbf24',
      false,
      true,
      elapsed,
    );
  }

  // Right: Stone Clock Tower
  drawClockTower(ctx, rightAnchor + 20, plazaTopY + 3, elapsed);

  // 6. Swaying Festival Banners strung across the square
  drawFestivalBunting(ctx, leftAnchor + 46, plazaTopY - 34, centerX - 48, plazaTopY - 26, elapsed);
  drawFestivalBunting(ctx, centerX + 52, plazaTopY - 28, rightAnchor + 22, plazaTopY - 38, elapsed);

  // 7. Sunlit Stone Cobblestone Plaza
  px(ctx, 0, plazaTopY, w, h - plazaTopY, '#94a3b8');
  px(ctx, 0, plazaTopY, w, 2, '#cbd5e1'); // curb highlight
  px(ctx, 0, plazaTopY + 2, w, 1, '#64748b');

  // Interlocking pixel cobblestones with warm/cool variation
  for (let row = 0; row < Math.ceil((h - plazaTopY) / 7); row++) {
    const cy = plazaTopY + 4 + row * 7;
    const offset = (row % 2) * 8;
    for (let cx = -8 + offset; cx < w; cx += 16) {
      const shade = ((row * 7 + Math.floor(cx / 16) * 3) % 3);
      const stoneCol = shade === 0 ? '#cbd5e1' : shade === 1 ? '#b6c2d1' : '#9aa8ba';
      px(ctx, cx + 1, cy + 1, 14, 5, stoneCol);
      px(ctx, cx + 1, cy + 1, 13, 1, '#e2e8f0'); // top sunlit bevel
      px(ctx, cx, cy, 16, 1, '#64748b'); // horizontal mortar
      px(ctx, cx, cy, 1, 7, '#64748b'); // vertical mortar
    }
  }

  // Decorative plaza center mosaic ring under the fountain
  px(ctx, centerX - 34, plazaTopY + 11, 68, 12, '#cbd5e1');
  px(ctx, centerX - 32, plazaTopY + 12, 64, 10, '#e2e8f0');
  px(ctx, centerX - 28, plazaTopY + 13, 56, 8, '#94a3b8');

  // 8. Center Bubbling Stone Fountain
  drawFountain(ctx, centerX, plazaTopY + 16, elapsed);

  // 9. Foreground Corner Bushes & Wildflowers
  const bushPositions = [14, 34, w - 34, w - 14];
  for (const bx of bushPositions) {
    const by = h - 8;
    px(ctx, bx - 10, by - 6, 20, 10, '#14532d');
    px(ctx, bx - 8, by - 8, 16, 8, '#16a34a');
    px(ctx, bx - 5, by - 9, 10, 4, '#4ade80');
    // Tiny flowers
    px(ctx, bx - 5, by - 6, 2, 2, '#fde047');
    px(ctx, bx + 3, by - 5, 2, 2, '#fb7185');
    px(ctx, bx - 1, by - 3, 2, 2, '#38bdf8');
  }
}

/**
 * Renders the 16-bit Pixel-Art Wooden Typing Dojo ("タイピング道場").
 */
export function renderDojoScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const floorY = Math.round(h * 0.68);
  const centerX = Math.round(w * 0.5);

  // 1. Back Cedar Wood Wall
  px(ctx, 0, 0, w, floorY, '#451a03');
  for (let y = 0; y < floorY; y += 10) {
    px(ctx, 0, y, w, 9, '#5c280c');
    px(ctx, 0, y, w, 1, '#78350f');
  }

  // Overhead heavy timber roof beams
  px(ctx, 0, 0, w, 16, '#291003');
  px(ctx, 0, 14, w, 3, '#78350f');
  for (let bx = 24; bx < w; bx += 76) {
    px(ctx, bx, 0, 10, floorY, '#3b1806');
    px(ctx, bx + 1, 0, 2, floorY, '#662d10');
  }

  // 2. Shoji Sliding Paper Windows (left & right of center)
  const shojiPositions = [Math.round(w * 0.16), Math.round(w * 0.72)];
  for (const sx of shojiPositions) {
    const sw = 48;
    const sh = 52;
    const sy = floorY - sh - 12;
    px(ctx, sx - 2, sy - 2, sw + 4, sh + 4, '#291003');
    px(ctx, sx, sy, sw, sh, '#fef3c7');
    px(ctx, sx, sy, sw, 14, '#fde68a');
    // Soft bamboo silhouette behind shoji paper
    px(ctx, sx + 12, sy + 4, 2, sh - 6, '#d9f99d');
    px(ctx, sx + 14, sy + 14, 6, 2, '#bef264');
    px(ctx, sx + 32, sy + 8, 2, sh - 10, '#d9f99d');
    // Shoji wooden lattice grid
    for (let gx = sx + 12; gx < sx + sw; gx += 12) {
      px(ctx, gx, sy, 2, sh, '#78350f');
    }
    for (let gy = sy + 13; gy < sy + sh; gy += 13) {
      px(ctx, sx, gy, sw, 2, '#78350f');
    }
  }

  // 3. Center Hanging Calligraphy Scroll (掛軸)
  const scrollW = 34;
  const scrollH = 54;
  const scrollX = centerX - Math.floor(scrollW / 2);
  const scrollY = floorY - scrollH - 14;
  px(ctx, scrollX - 3, scrollY - 2, scrollW + 6, 3, '#d97706'); // top roller
  px(ctx, scrollX - 1, scrollY + 1, scrollW + 2, scrollH, '#1e3a8a'); // brocade border
  px(ctx, scrollX + 3, scrollY + 5, scrollW - 6, scrollH - 10, '#fef9c3'); // parchment
  px(ctx, scrollX - 3, scrollY + scrollH, scrollW + 6, 3, '#d97706'); // bottom roller
  // Pixel calligraphy brush emblem ("道" inspired bold strokes)
  px(ctx, centerX - 6, scrollY + 14, 12, 2, '#1e293b');
  px(ctx, centerX - 1, scrollY + 11, 2, 18, '#1e293b');
  px(ctx, centerX - 5, scrollY + 20, 10, 2, '#1e293b');
  px(ctx, centerX - 5, scrollY + 26, 10, 2, '#1e293b');
  px(ctx, centerX - 8, scrollY + 31, 16, 3, '#1e293b');
  // Red hanko stamp
  px(ctx, centerX + 5, scrollY + 37, 4, 4, '#dc2626');

  // 4. Swaying Warm Paper Lanterns
  const lanternXs = [centerX - 52, centerX + 52];
  for (let i = 0; i < lanternXs.length; i++) {
    const sway = Math.round(Math.sin(elapsed * 2.4 + i * 1.4) * 1.5);
    const lx = lanternXs[i] + sway;
    const ly = 24;
    // Cord
    px(ctx, lanternXs[i], 14, 1, 10, '#1c120c');
    // Warm glow halo
    ctx.globalAlpha = 0.2 + Math.sin(elapsed * 5 + i) * 0.05;
    px(ctx, lx - 11, ly - 3, 22, 22, '#fbbf24');
    ctx.globalAlpha = 1;
    // Lantern cap & body
    px(ctx, lx - 4, ly, 8, 2, '#1c120c');
    px(ctx, lx - 6, ly + 2, 12, 12, '#ef4444');
    px(ctx, lx - 4, ly + 3, 8, 10, '#f97316');
    px(ctx, lx - 2, ly + 4, 4, 8, '#fef08a');
    px(ctx, lx - 6, ly + 6, 12, 1, '#991b1b');
    px(ctx, lx - 6, ly + 10, 12, 1, '#991b1b');
    px(ctx, lx - 4, ly + 14, 8, 2, '#1c120c');
  }

  // 5. Polished Wooden Dojo Floor
  px(ctx, 0, floorY, w, h - floorY, '#92400e');
  px(ctx, 0, floorY, w, 2, '#451a03'); // baseboard shadow
  for (let row = 0; row < Math.ceil((h - floorY) / 9); row++) {
    const py = floorY + 2 + row * 9;
    px(ctx, 0, py, w, 8, row % 2 === 0 ? '#b45309' : '#a14807');
    px(ctx, 0, py, w, 1, '#d97706'); // wood sheen
    px(ctx, 0, py + 8, w, 1, '#78350f'); // plank seam
    const seamOff = (row % 2) * 24;
    for (let sx = seamOff; sx < w; sx += 48) {
      px(ctx, sx, py, 1, 9, '#78350f');
    }
  }

  // 6. Tatami Training Mats under Hero (left) and Dummy (right)
  const leftMatX = Math.round(w * 0.22);
  const rightMatX = Math.round(w * 0.78);
  const matY = Math.round(h * 0.77);
  for (const mx of [leftMatX, rightMatX]) {
    px(ctx, mx - 34, matY, 68, 14, '#14532d');
    px(ctx, mx - 31, matY + 2, 62, 10, '#84cc16');
    px(ctx, mx - 31, matY + 2, 62, 2, '#bef264');
  }
}

/**
 * Renders the 16-bit Pixel-Art Grand Race Track ("タイピングレース").
 */
export function renderRaceScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const trackTopY = Math.round(h * 0.44);
  const trackH = Math.round(h * 0.50);

  // Sky
  px(ctx, 0, 0, w, Math.round(h * 0.20), '#1d4ed8');
  px(ctx, 0, Math.round(h * 0.20), w, Math.round(h * 0.16), '#38bdf8');
  px(ctx, 0, Math.round(h * 0.36), w, trackTopY - Math.round(h * 0.36) + 2, '#bae6fd');
  drawDitherBand(ctx, Math.round(h * 0.20) - 1, w, '#1d4ed8', '#38bdf8');

  // Drifting clouds
  const cloudWrap = w + 80;
  drawPixelCloud(ctx, ((elapsed * 10 + 40) % cloudWrap) - 40, h * 0.12, 1);
  drawPixelCloud(ctx, ((elapsed * 7 + w * 0.55) % cloudWrap) - 40, h * 0.18, 0.8);

  // Rolling hills & cheering stadium flags
  for (let x = 0; x < w; x += 2) {
    const hill = Math.sin(x * 0.025 + elapsed * 0.5) * 6;
    const hy = Math.round(trackTopY - 12 - hill);
    px(ctx, x, hy, 2, trackTopY - hy + 2, '#16a34a');
    px(ctx, x, hy, 2, 2, '#4ade80');
  }

  // Spectator fence & festival pennants along top of track
  px(ctx, 0, trackTopY - 8, w, 8, '#15803d');
  for (let fx = 0; fx < w; fx += 12) {
    px(ctx, fx, trackTopY - 7, 2, 7, '#f8fafc');
    const flagCol = ['#ef4444', '#fde047', '#38bdf8', '#34d399'][(fx / 12) % 4];
    px(ctx, fx + 2, trackTopY - 7, 6, 3, flagCol);
  }
  px(ctx, 0, trackTopY - 5, w, 1, '#e2e8f0');

  // 4-Lane Dirt & Cobble Race Track
  px(ctx, 0, trackTopY, w, h - trackTopY, '#b45309');
  const laneH = Math.floor(trackH / 4);
  for (let lane = 0; lane < 4; lane++) {
    const ly = trackTopY + lane * laneH;
    px(ctx, 0, ly, w, laneH, lane % 2 === 0 ? '#d97706' : '#c26508');
    px(ctx, 0, ly, w, 1, '#fef3c7'); // lane divider
    // Distance dashes
    const dashShift = Math.floor(elapsed * 24) % 24;
    for (let dx = -dashShift; dx < w; dx += 24) {
      px(ctx, dx, ly + Math.floor(laneH / 2), 6, 1, 'rgba(254, 243, 199, 0.35)');
    }
  }
  // Bottom grass strip
  px(ctx, 0, trackTopY + trackH, w, h - (trackTopY + trackH), '#16a34a');
  px(ctx, 0, trackTopY + trackH, w, 2, '#4ade80');

  // Checkered Finish Line on right (at 88% width)
  const finishX = Math.round(w * 0.88);
  for (let y = trackTopY; y < trackTopY + trackH; y += 4) {
    const odd = ((y - trackTopY) / 4) % 2 === 0;
    px(ctx, finishX, y, 4, 4, odd ? '#ffffff' : '#0f172a');
    px(ctx, finishX + 4, y, 4, 4, odd ? '#0f172a' : '#ffffff');
  }
  // Finish banner post
  px(ctx, finishX + 3, trackTopY - 22, 2, 22, '#fde047');
  px(ctx, finishX - 10, trackTopY - 22, 24, 7, '#ef4444');
  px(ctx, finishX - 8, trackTopY - 20, 20, 3, '#fef08a');
}

/**
 * Renders the 16-bit Pixel-Art Colosseum Arena ("タイピングバトル").
 */
export function renderBattleScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const floorY = Math.round(h * 0.64);
  const centerX = Math.round(w * 0.5);

  // Dramatic twilight castle sky
  px(ctx, 0, 0, w, Math.round(h * 0.24), '#0f172a');
  px(ctx, 0, Math.round(h * 0.24), w, Math.round(h * 0.22), '#1e1b4b');
  px(ctx, 0, Math.round(h * 0.46), w, floorY - Math.round(h * 0.46) + 2, '#312e81');
  drawDitherBand(ctx, Math.round(h * 0.24) - 1, w, '#0f172a', '#1e1b4b');
  drawDitherBand(ctx, Math.round(h * 0.46) - 1, w, '#1e1b4b', '#312e81');

  // Twinkling stars
  for (let i = 0; i < 18; i++) {
    const sx = (i * 53 + 17) % w;
    const sy = (i * 29 + 9) % Math.round(h * 0.38);
    const twinkle = Math.sin(elapsed * 4 + i) > 0.2;
    px(ctx, sx, sy, twinkle ? 2 : 1, twinkle ? 2 : 1, twinkle ? '#fef08a' : '#94a3b8');
  }

  // Crescent Moon
  const moonX = Math.round(w * 0.80);
  const moonY = Math.round(h * 0.16);
  px(ctx, moonX - 6, moonY - 6, 12, 12, '#fef08a');
  px(ctx, moonX - 2, moonY - 6, 8, 10, '#0f172a');

  // Stone Colosseum Arches in background
  const wallTop = floorY - 38;
  px(ctx, 0, wallTop, w, 38, '#334155');
  px(ctx, 0, wallTop, w, 2, '#64748b');
  for (let ax = 12; ax < w; ax += 44) {
    px(ctx, ax, wallTop + 6, 24, 32, '#1e293b');
    px(ctx, ax + 2, wallTop + 4, 20, 4, '#1e293b');
    // Flickering wall torch between arches
    const tx = ax + 33;
    const ty = wallTop + 14;
    px(ctx, tx, ty, 3, 8, '#78350f');
    const flick = Math.floor(elapsed * 10 + ax) % 2;
    px(ctx, tx - 1, ty - 4 - flick, 5, 4 + flick, '#f97316');
    px(ctx, tx, ty - 3, 3, 3, '#fde047');
  }

  // Stone Arena Floor
  px(ctx, 0, floorY, w, h - floorY, '#475569');
  px(ctx, 0, floorY, w, 2, '#94a3b8');
  for (let row = 0; row < Math.ceil((h - floorY) / 10); row++) {
    const py = floorY + 2 + row * 10;
    px(ctx, 0, py, w, 9, row % 2 === 0 ? '#475569' : '#3e4c5e');
    px(ctx, 0, py + 9, w, 1, '#1e293b');
  }

  // Glowing Arcane Duel Circle on floor
  const pulse = 0.25 + Math.sin(elapsed * 3.5) * 0.1;
  ctx.globalAlpha = pulse;
  px(ctx, centerX - 70, floorY + 20, 140, 26, '#38bdf8');
  px(ctx, centerX - 58, floorY + 23, 116, 20, '#1e293b');
  ctx.globalAlpha = 1;
}

/**
 * Renders the 16-bit Pixel-Art Starlit Defense Rampart ("ワードサバイバル").
 */
export function renderSurvivalScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const groundY = Math.round(h * 0.56);

  // Deep indigo dusk sky
  px(ctx, 0, 0, w, Math.round(h * 0.28), '#0c1445');
  px(ctx, 0, Math.round(h * 0.28), w, groundY - Math.round(h * 0.28) + 2, '#1e3a8a');
  drawDitherBand(ctx, Math.round(h * 0.28) - 1, w, '#0c1445', '#1e3a8a');

  // Distant pine forest silhouette
  for (let x = 0; x < w; x += 14) {
    const ph = 18 + ((x * 7) % 14);
    px(ctx, x, groundY - ph, 10, ph, '#0f291e');
    px(ctx, x + 2, groundY - ph - 4, 6, 4, '#14532d');
  }

  // Defense Field (grassy battlefield with stone path lanes)
  px(ctx, 0, groundY, w, h - groundY, '#14532d');
  px(ctx, 0, groundY, w, 2, '#22c55e');

  // Left Castle Defense Barrier Line (at 20% width)
  const wallX = Math.round(w * 0.20);
  px(ctx, wallX - 3, groundY, 6, h - groundY, '#64748b');
  px(ctx, wallX - 2, groundY, 2, h - groundY, '#cbd5e1');
  // Subtle magic barrier shimmer
  ctx.globalAlpha = 0.28 + Math.sin(elapsed * 6) * 0.1;
  px(ctx, wallX + 3, groundY, 3, h - groundY, '#38bdf8');
  ctx.globalAlpha = 1;

  // 3 faint approach lanes on the right
  const fieldH = h - groundY;
  for (let i = 1; i <= 2; i++) {
    px(ctx, wallX + 6, groundY + Math.round((fieldH * i) / 3), w - wallX - 6, 1, 'rgba(74, 222, 128, 0.2)');
  }
}

/**
 * Renders the 16-bit Pixel-Art Grand Academy Library Stage ("タイピングクイズ").
 */
export function renderQuizScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
): void {
  const floorY = Math.round(h * 0.68);
  const centerX = Math.round(w * 0.5);

  // Warm library wall
  px(ctx, 0, 0, w, floorY, '#2e1a12');
  // Tall wooden bookshelves across back wall
  for (let bx = 8; bx < w - 8; bx += 42) {
    px(ctx, bx, 12, 36, floorY - 12, '#451a03');
    px(ctx, bx + 2, 14, 32, floorY - 16, '#271005');
    for (let sy = 20; sy < floorY - 10; sy += 16) {
      px(ctx, bx + 2, sy + 12, 32, 3, '#78350f');
      // Colorful pixel books
      const bookCols = ['#ef4444', '#38bdf8', '#fde047', '#34d399', '#a855f7', '#fb923c'];
      for (let k = 0; k < 6; k++) {
        const bh = 9 + ((bx + k * 3 + sy) % 4);
        px(ctx, bx + 4 + k * 5, sy + 12 - bh, 4, bh, bookCols[(bx + k + sy) % bookCols.length]);
      }
    }
  }

  // Spotlight beam in center
  ctx.globalAlpha = 0.14 + Math.sin(elapsed * 2.5) * 0.03;
  px(ctx, centerX - 64, 0, 128, floorY + 24, '#fef08a');
  ctx.globalAlpha = 1;

  // Checkered marble & wood academy stage floor
  px(ctx, 0, floorY, w, h - floorY, '#5c280c');
  px(ctx, 0, floorY, w, 2, '#d97706');
  for (let row = 0; row < Math.ceil((h - floorY) / 10); row++) {
    const py = floorY + 2 + row * 10;
    for (let cx = 0; cx < w; cx += 16) {
      const alt = (row + Math.floor(cx / 16)) % 2 === 0;
      px(ctx, cx, py, 16, 10, alt ? '#78350f' : '#5c280c');
    }
  }

  // Glowing Crystal Quiz Podium in center
  px(ctx, centerX - 14, floorY + 4, 28, 16, '#1e3a8a');
  px(ctx, centerX - 16, floorY + 2, 32, 4, '#fde047');
  const orbY = floorY - 6 + Math.round(Math.sin(elapsed * 4) * 2);
  px(ctx, centerX - 4, orbY, 8, 8, '#38bdf8');
  px(ctx, centerX - 2, orbY + 2, 4, 4, '#ffffff');
}

