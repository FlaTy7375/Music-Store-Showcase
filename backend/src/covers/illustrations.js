function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function hexToRgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function darken(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`;
}
function mixHex(a, b, t) {
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  return `rgb(${(r1 + (r2 - r1) * t) | 0},${(g1 + (g2 - g1) * t) | 0},${(b1 + (b2 - b1) * t) | 0})`;
}

function softBlob(ctx, x, y, rx, ry, color, alpha = 0.85) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(0.55, hexToRgba(color, alpha * 0.45));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function skyGradient(ctx, pal, W, H, rng, horizon = 0.58) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[0]);
  g.addColorStop(horizon * 0.55, pal[1]);
  g.addColorStop(horizon, pal[2]);
  g.addColorStop(1, pal[Math.min(pal.length - 1, 3)] || pal[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sx = W * (0.15 + rng() * 0.7), sy = H * (0.12 + rng() * 0.18);
  softBlob(ctx, sx, sy, W * (0.14 + rng() * 0.1), H * (0.1 + rng() * 0.06), pal[pal.length - 1], 0.95);
  for (let i = 0; i < 5 + Math.floor(rng() * 6); i++) {
    softBlob(ctx, rng() * W, rng() * H * horizon, W * (0.08 + rng() * 0.14), H * (0.025 + rng() * 0.035),
      pal[1 + (i % 2)], 0.25 + rng() * 0.25);
  }
}

function layeredMountains(ctx, pal, noise, fbm, rng, W, H, baseY) {
  for (let l = 0; l < 4; l++) {
    const y0 = baseY + l * H * 0.045;
    const amp = H * (0.09 - l * 0.012) * (0.7 + rng() * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const n = fbm(noise, x / W * (2 + l * 0.8) + l * 3 + rng() * 2, l, 4);
      ctx.lineTo(x, y0 + n * amp);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const col = mixHex(pal[1 + (l % 2)], pal[0], l * 0.18);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.08 + l * 0.04);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawLakeReflection(ctx, pal, rng, W, H, waterY) {
  const wg = ctx.createLinearGradient(0, waterY, 0, H);
  wg.addColorStop(0, pal[2]);
  wg.addColorStop(0.35, darken(pal[2], 0.75));
  wg.addColorStop(1, darken(pal[1], 0.55));
  ctx.fillStyle = wg;
  ctx.fillRect(0, waterY, W, H - waterY);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, waterY, W, (H - waterY) * 0.42);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i++) {
    ctx.strokeStyle = hexToRgba('#ffffff', 0.04 + rng() * 0.06);
    ctx.beginPath();
    ctx.moveTo(rng() * W, waterY + rng() * (H - waterY));
    ctx.lineTo(rng() * W, waterY + rng() * (H - waterY));
    ctx.stroke();
  }
}

function drawDetailedTree(ctx, x, baseY, h, pal, rng, lean = 0) {
  const w = h * 0.14;
  ctx.fillStyle = darken(pal[1], 0.35 + rng() * 0.15);
  ctx.fillRect(x - w / 2 + lean, baseY - h * 0.22, w, h * 0.25);
  for (let c = 0; c < 5 + Math.floor(rng() * 4); c++) {
    const cy = baseY - h * (0.15 + c * 0.14);
    const cr = h * (0.22 - c * 0.025) * (0.85 + rng() * 0.3);
    softBlob(ctx, x + lean * (c / 5), cy, cr, cr * 0.82, mixHex(pal[2], pal[1], c * 0.12), 0.75 + rng() * 0.2);
  }
}

function drawWindowGrid(ctx, x, y, w, h, pal, rng, lit = 0.45) {
  const cols = 3 + Math.floor(rng() * 3), rows = 4 + Math.floor(rng() * 5);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (rng() > lit) continue;
    const warm = rng() < 0.6;
    ctx.fillStyle = hexToRgba(warm ? pal[pal.length - 1] : '#a8c8ff', 0.35 + rng() * 0.55);
    ctx.fillRect(x + (w / cols) * c + w * 0.04, y + (h / rows) * r + h * 0.05, w / cols * 0.55, h / rows * 0.45);
  }
}

function drawFace(ctx, cx, cy, s, pal, rng) {
  softBlob(ctx, cx, cy, s * 1.1, s * 1.25, pal[2], 0.35);
  ctx.fillStyle = mixHex(pal[2], '#f0d5c8', 0.35 + rng() * 0.15);
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.72, s * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 12 + Math.floor(rng() * 10); i++) {
    const a = Math.PI * 0.9 + (i / 20) * Math.PI * 1.3;
    const len = s * (0.5 + rng() * 0.5);
    ctx.strokeStyle = darken(pal[0], 0.25 + rng() * 0.2);
    ctx.lineWidth = 1 + rng() * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.5, cy - s * 0.35);
    ctx.quadraticCurveTo(cx + Math.cos(a) * len, cy - s * 0.8, cx + Math.cos(a) * len * 1.1, cy - s * (0.9 + rng() * 0.3));
    ctx.stroke();
  }
  const eyeY = cy - s * 0.08, eyeOff = s * 0.28;
  for (const ex of [cx - eyeOff, cx + eyeOff]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, s * 0.14, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.beginPath();
    ctx.arc(ex, eyeY, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex + s * 0.025, eyeY - s * 0.02, s * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = darken(pal[0], 0.45);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.05);
  ctx.quadraticCurveTo(cx - s * 0.05, cy + s * 0.22, cx, cy + s * 0.18);
  ctx.quadraticCurveTo(cx + s * 0.05, cy + s * 0.22, cx, cy + s * 0.05);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(darken(pal[pal.length - 1], 0.8), 0.55);
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.32, s * 0.18, s * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
}

function applyPainterlyGrain(ctx, noise, fbm, W, H, amount = 12) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4) % W;
    const y = (i / 4 / W) | 0;
    const n = fbm(noise, x * 0.04, y * 0.04, 2) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

const ILLUSTRATIONS = {
  alpine_lake(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.52);
    layeredMountains(ctx, pal, noise, fbm, rng, W, H, H * 0.38);
    drawLakeReflection(ctx, pal, rng, W, H, H * 0.54);
    for (let i = 0; i < 8 + Math.floor(rng() * 6); i++) {
      drawDetailedTree(ctx, W * rng(), H * 0.54, H * (0.12 + rng() * 0.18), pal, rng);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = hexToRgba(pal[1], 0.35 + rng() * 0.4);
      ctx.fillRect(rng() * W, H * 0.58 + rng() * H * 0.38, 1 + rng() * 2, 4 + rng() * 8);
    }
  },

  golden_hour_road(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.48);
    softBlob(ctx, W * 0.72, H * 0.28, W * 0.35, H * 0.2, pal[pal.length - 1], 0.55);
    layeredMountains(ctx, pal, noise, fbm, rng, W, H, H * 0.42);
    ctx.fillStyle = darken(pal[1], 0.48);
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    const vx = W * 0.48;
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.beginPath();
    ctx.moveTo(vx - W * 0.03, H);
    ctx.lineTo(vx - W * 0.22, H * 0.58);
    ctx.lineTo(vx + W * 0.22, H * 0.58);
    ctx.lineTo(vx + W * 0.03, H);
    ctx.fill();
    for (let i = 0; i < 14; i++) {
      drawDetailedTree(ctx, W * (0.02 + i * 0.07), H * 0.62, H * (0.1 + rng() * 0.12), pal, rng, (rng() - 0.5) * 8);
    }
  },

  rainy_city(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, darken(pal[0], 0.55));
    g.addColorStop(1, pal[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    let x = 0;
    while (x < W) {
      const bw = W * (0.07 + rng() * 0.09), bh = H * (0.35 + rng() * 0.45);
      ctx.fillStyle = darken(pal[1], 0.35 + rng() * 0.15);
      ctx.fillRect(x, H - bh, bw, bh);
      drawWindowGrid(ctx, x + bw * 0.08, H - bh + bh * 0.08, bw * 0.84, bh * 0.75, pal, rng, 0.55);
      x += bw + W * 0.012;
    }
    ctx.fillStyle = darken(pal[0], 0.28);
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
    for (let i = 0; i < 120; i++) {
      ctx.strokeStyle = hexToRgba('#c8d8ff', 0.08 + rng() * 0.15);
      ctx.lineWidth = 0.5 + rng();
      const rx = rng() * W;
      ctx.beginPath();
      ctx.moveTo(rx, rng() * H * 0.5);
      ctx.lineTo(rx - 3, rng() * H * 0.5 + 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = pal[pal.length - 1];
    ctx.fillRect(0, H * 0.78, W, H * 0.04);
    ctx.globalAlpha = 1;
  },

  artist_portrait(ctx, pal, noise, fbm, rng, W, H) {
    const bg = ctx.createRadialGradient(W / 2, H * 0.42, W * 0.05, W / 2, H * 0.42, W * 0.55);
    bg.addColorStop(0, pal[2]);
    bg.addColorStop(0.55, pal[1]);
    bg.addColorStop(1, darken(pal[0], 0.45));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) {
      softBlob(ctx, rng() * W, rng() * H, W * (0.04 + rng() * 0.08), H * (0.03 + rng() * 0.05),
        pal[3] || pal[2], 0.15 + rng() * 0.2);
    }
    ctx.fillStyle = darken(pal[0], 0.55);
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 1.05, W * 0.42, H * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFace(ctx, W / 2, H * 0.4, W * 0.16, pal, rng);
  },

  forest_path(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.35);
    softBlob(ctx, W * 0.3, H * 0.15, W * 0.25, H * 0.12, pal[pal.length - 1], 0.4);
    ctx.fillStyle = darken(pal[1], 0.42);
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    const pathX = W * 0.5;
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.beginPath();
    ctx.moveTo(pathX - W * 0.04, H);
    ctx.lineTo(pathX - W * 0.18, H * 0.55);
    ctx.lineTo(pathX + W * 0.18, H * 0.55);
    ctx.lineTo(pathX + W * 0.04, H);
    ctx.fill();
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 10; i++) {
        drawDetailedTree(ctx, pathX + side * W * (0.22 + i * 0.04 + rng() * 0.05), H * 0.55,
          H * (0.18 + rng() * 0.22), pal, rng, side * rng() * 6);
      }
    }
    for (let i = 0; i < 25; i++) {
      const lx = pathX + (rng() - 0.5) * W * 0.35, ly = H * (0.58 + rng() * 0.35);
      softBlob(ctx, lx, ly, W * 0.015, H * 0.012, pal[3] || pal[2], 0.4);
    }
  },

  cozy_studio(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.38);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.48);
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    const wx = W * 0.08, wy = H * 0.12, ww = W * 0.42, wh = H * 0.38;
    softBlob(ctx, wx + ww * 0.6, wy + wh * 0.4, ww * 0.5, wh * 0.45, pal[pal.length - 1], 0.35);
    ctx.fillStyle = mixHex(pal[1], pal[2], 0.4);
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = darken(pal[0], 0.35);
    ctx.lineWidth = W * 0.012;
    ctx.strokeRect(wx, wy, ww, wh);
    for (let i = 0; i < 50; i++) {
      ctx.strokeStyle = hexToRgba('#aaccff', 0.06 + rng() * 0.12);
      ctx.beginPath();
      ctx.moveTo(wx + rng() * ww, wy);
      ctx.lineTo(wx + rng() * ww - 2, wy + wh);
      ctx.stroke();
    }
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(W * 0.08, H * 0.58, W * 0.38, H * 0.12);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(W * 0.55, H * 0.48, W * 0.32, H * 0.14);
    for (let k = 0; k < 18; k++) {
      ctx.fillStyle = hexToRgba(pal[3] || pal[2], 0.45 + rng() * 0.4);
      ctx.fillRect(W * (0.57 + (k % 6) * 0.045), H * (0.5 + Math.floor(k / 6) * 0.035), W * 0.025, H * 0.02);
    }
    softBlob(ctx, W * 0.82, H * 0.55, W * 0.08, H * 0.1, pal[pal.length - 1], 0.7);
  },

  live_concert(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.15);
    ctx.fillRect(0, 0, W, H);
    for (let b = 0; b < 6; b++) {
      const sx = W * (0.1 + b * 0.15);
      const beam = ctx.createLinearGradient(sx, 0, sx + (rng() - 0.5) * W * 0.2, H * 0.7);
      beam.addColorStop(0, hexToRgba(pal[1 + (b % 3)], 0.55));
      beam.addColorStop(1, hexToRgba(pal[1 + (b % 3)], 0));
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx - W * 0.06, 0);
      ctx.lineTo(sx + W * 0.06, 0);
      ctx.lineTo(sx + W * 0.28, H * 0.68);
      ctx.lineTo(sx - W * 0.28, H * 0.68);
      ctx.fill();
    }
    softBlob(ctx, W / 2, H * 0.35, W * 0.35, H * 0.25, '#ffffff', 0.12);
    ctx.fillStyle = darken(pal[0], 0.12);
    for (let i = 0; i < 35; i++) {
      const hx = rng() * W, hy = H * (0.68 + rng() * 0.12);
      ctx.beginPath();
      ctx.ellipse(hx, hy, W * (0.018 + rng() * 0.02), H * (0.025 + rng() * 0.02), 0, 0, Math.PI * 2);
      ctx.fill();
      if (rng() < 0.15) {
        ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.8);
        ctx.fillRect(hx - 1, hy - H * 0.04, 2, 3);
        ctx.fillStyle = darken(pal[0], 0.12);
      }
    }
    drawFace(ctx, W / 2, H * 0.38, W * 0.09, pal, rng);
  },

  ocean_storm(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.45);
    for (let w = 0; w < 6; w++) {
      const wy = H * (0.52 + w * 0.07);
      ctx.fillStyle = hexToRgba(mixHex(pal[2], pal[1], w * 0.12), 0.75);
      ctx.beginPath();
      ctx.moveTo(0, wy);
      for (let x = 0; x <= W; x += 8) {
        ctx.lineTo(x, wy + Math.sin(x / W * Math.PI * (3 + w) + rng() * 2) * H * 0.025);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = darken(pal[1], 0.42);
    ctx.beginPath();
    ctx.moveTo(0, H * 0.48);
    for (let x = 0; x <= W; x += 5) ctx.lineTo(x, H * 0.42 + fbm(noise, x / W * 2, 0, 3) * H * 0.06);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = hexToRgba('#fff', 0.25);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W * (0.2 + i * 0.25), H * 0.35);
      ctx.quadraticCurveTo(W * (0.22 + i * 0.25), H * 0.32, W * (0.28 + i * 0.25), H * 0.36);
      ctx.stroke();
    }
  },

  desert_sunset(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.35, pal[1]);
    g.addColorStop(0.65, pal[2]);
    g.addColorStop(1, darken(pal[1], 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W * 0.5, H * 0.38, W * 0.2, H * 0.12, pal[pal.length - 1], 0.9);
    for (let d = 0; d < 5; d++) {
      const dy = H * (0.55 + d * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) {
        ctx.lineTo(x, dy + fbm(noise, x / W * (1.5 + d) + d * 2, d, 3) * H * (0.05 + d * 0.008));
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = mixHex(pal[1], pal[0], d * 0.15);
      ctx.fill();
    }
    if (rng() < 0.7) {
      ctx.fillStyle = darken(pal[0], 0.35);
      ctx.beginPath();
      ctx.moveTo(W * 0.6, H * 0.62);
      ctx.lineTo(W * 0.62, H * 0.48);
      ctx.lineTo(W * 0.64, H * 0.62);
      ctx.fill();
    }
  },

  vinyl_moment(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.42);
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W * 0.35, H * 0.35, W * 0.3, H * 0.25, pal[pal.length - 1], 0.25);
    ctx.fillStyle = darken(pal[1], 0.48);
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.fillStyle = '#0c0c0e';
    ctx.beginPath();
    ctx.arc(W * 0.38, H * 0.45, W * 0.18, 0, Math.PI * 2);
    ctx.fill();
    for (let g = 0; g < 14; g++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.02 + g * 0.004})`;
      ctx.beginPath();
      ctx.arc(W * 0.38, H * 0.45, W * (0.04 + g * 0.009), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = pal[pal.length - 1];
    ctx.beginPath();
    ctx.arc(W * 0.38, H * 0.45, W * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(W * 0.38, H * 0.45, W * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(W * 0.55, H * 0.52, W * 0.28, H * 0.025);
    softBlob(ctx, W * 0.68, H * 0.42, W * 0.06, H * 0.08, pal[3] || pal[2], 0.35);
  },

  flower_field_portrait(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.42);
    ctx.fillStyle = pal[1];
    ctx.fillRect(0, H * 0.48, W, H * 0.52);
    for (let i = 0; i < 80; i++) {
      const fx = rng() * W, fy = H * (0.5 + rng() * 0.45);
      ctx.strokeStyle = darken(pal[2], 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 8 - rng() * 16);
      ctx.stroke();
      softBlob(ctx, fx, fy - 10 - rng() * 14, 4 + rng() * 5, 3 + rng() * 4, pal[2 + (i % 3)], 0.65);
    }
    ctx.fillStyle = darken(pal[0], 0.5);
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 1.02, W * 0.35, H * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFace(ctx, W / 2, H * 0.38, W * 0.13, pal, rng);
  },

  neon_district(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.2);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[0], 0.32);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    let x = 0;
    while (x < W) {
      const bw = W * (0.08 + rng() * 0.1), bh = H * (0.4 + rng() * 0.35);
      ctx.fillStyle = darken(pal[1], 0.3);
      ctx.fillRect(x, H * 0.72 - bh, bw, bh);
      for (let s = 0; s < 4; s++) {
        const col = pal[1 + (s % (pal.length - 1))];
        ctx.fillStyle = hexToRgba(col, 0.65);
        ctx.fillRect(x + bw * 0.05, H * 0.72 - bh + bh * (0.1 + s * 0.18), bw * 0.9, H * 0.018);
        softBlob(ctx, x + bw * 0.5, H * 0.72 - bh + bh * (0.12 + s * 0.18), bw * 0.35, H * 0.04, col, 0.35);
      }
      drawWindowGrid(ctx, x + bw * 0.1, H * 0.72 - bh + bh * 0.35, bw * 0.8, bh * 0.5, pal, rng, 0.65);
      x += bw + W * 0.008;
    }
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = pal[pal.length - 1];
    ctx.fillRect(0, H * 0.72, W, H * 0.03);
    ctx.globalAlpha = 1;
  },

  classical_hall(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, darken(pal[0], 0.35));
    g.addColorStop(0.5, pal[1]);
    g.addColorStop(1, darken(pal[1], 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let c = 0; c < 6; c++) {
      const cx = W * (0.12 + c * 0.14);
      ctx.fillStyle = mixHex(pal[2], '#f5f0e8', 0.3);
      ctx.fillRect(cx, H * 0.25, W * 0.045, H * 0.48);
      ctx.beginPath();
      ctx.arc(cx + W * 0.022, H * 0.25, W * 0.035, Math.PI, 0);
      ctx.fill();
    }
    softBlob(ctx, W / 2, H * 0.2, W * 0.45, H * 0.2, pal[pal.length - 1], 0.2);
    ctx.fillStyle = darken(pal[0], 0.15);
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      ctx.arc(W * (0.08 + rng() * 0.84), H * (0.58 + rng() * 0.12), W * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  space_station(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.75})`;
      ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 2);
    }
    softBlob(ctx, W * 0.35, H * 0.55, W * 0.22, H * 0.18, pal[2], 0.85);
    ctx.fillStyle = mixHex(pal[2], pal[3] || pal[1], 0.35);
    ctx.beginPath();
    ctx.ellipse(W * 0.35, H * 0.55, W * 0.18, H * 0.14, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W * 0.35, H * 0.55, W * 0.28, H * 0.08, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    softBlob(ctx, W * 0.72, H * 0.35, W * 0.14, H * 0.14, pal[pal.length - 1], 0.5);
  },

  autumn_lane(ctx, pal, noise, fbm, rng, W, H) {
    skyGradient(ctx, pal, W, H, rng, 0.4);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
    perspectiveRoad(ctx, pal, rng, W, H);
    for (let i = 0; i < 16; i++) {
      drawDetailedTree(ctx, W * (0.02 + i * 0.06), H * 0.58, H * (0.14 + rng() * 0.16), pal, rng);
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = hexToRgba(pal[2 + (i % 3)], 0.55 + rng() * 0.4);
      ctx.beginPath();
      ctx.ellipse(rng() * W, H * (0.55 + rng() * 0.42), 3 + rng() * 4, 2 + rng() * 3, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  rooftop_sunset(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.45, pal[1]);
    g.addColorStop(0.75, pal[2]);
    g.addColorStop(1, darken(pal[1], 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    softBlob(ctx, W * 0.55, H * 0.32, W * 0.18, H * 0.1, pal[pal.length - 1], 0.95);
    ctx.fillStyle = darken(pal[1], 0.42);
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    let x = -5;
    while (x < W + 10) {
      const bw = W * (0.06 + rng() * 0.1), bh = H * (0.12 + rng() * 0.35);
      ctx.fillStyle = darken(pal[0], 0.35 + rng() * 0.2);
      ctx.fillRect(x, H * 0.55 - bh, bw, bh);
      x += bw + W * 0.008;
    }
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(0, H * 0.55, W, H * 0.06);
    drawFace(ctx, W * 0.72, H * 0.48, W * 0.055, pal, rng);
  }
};

function perspectiveRoad(ctx, pal, rng, W, H) {
  const vx = W * 0.48;
  ctx.fillStyle = darken(pal[2], 0.58);
  ctx.beginPath();
  ctx.moveTo(vx - W * 0.035, H);
  ctx.lineTo(vx - W * 0.2, H * 0.58);
  ctx.lineTo(vx + W * 0.2, H * 0.58);
  ctx.lineTo(vx + W * 0.035, H);
  ctx.fill();
}

const ILLUSTRATION_NAMES = Object.keys(ILLUSTRATIONS);

const GENRE_ILLUSTRATION_BIAS = {
  Pop: { artist_portrait: 2, flower_field_portrait: 2, golden_hour_road: 1.5, live_concert: 2 },
  Rock: { live_concert: 3, rooftop_sunset: 2, golden_hour_road: 1.5, artist_portrait: 1.5 },
  'Hip-Hop': { neon_district: 3, rainy_city: 2.5, artist_portrait: 2, live_concert: 1.5 },
  Jazz: { cozy_studio: 2, rainy_city: 2, classical_hall: 2.5, artist_portrait: 2 },
  Classical: { classical_hall: 3, alpine_lake: 2, forest_path: 2, ocean_storm: 1.5 },
  Electronic: { neon_district: 3, space_station: 2.5, live_concert: 2 },
  'R&B': { artist_portrait: 3, cozy_studio: 2, flower_field_portrait: 2, rainy_city: 1.5 },
  Country: { golden_hour_road: 3, alpine_lake: 2, desert_sunset: 2, autumn_lane: 2 },
  Blues: { rainy_city: 2.5, cozy_studio: 2, artist_portrait: 2 },
  Reggae: { ocean_storm: 2, alpine_lake: 2, flower_field_portrait: 2 },
  Soul: { artist_portrait: 3, live_concert: 2, flower_field_portrait: 2, cozy_studio: 1.5 },
  Folk: { forest_path: 3, alpine_lake: 2.5, autumn_lane: 2.5, golden_hour_road: 2 },
  Indie: { forest_path: 2.5, rooftop_sunset: 2, autumn_lane: 2, artist_portrait: 1.5 },
  Metal: { ocean_storm: 2.5, live_concert: 3, desert_sunset: 1.5, space_station: 1.5 },
  Punk: { live_concert: 3, neon_district: 2.5, rainy_city: 2 },
  Funk: { live_concert: 2.5, neon_district: 2, vinyl_moment: 2.5, artist_portrait: 2 },
  Latin: { flower_field_portrait: 2.5, ocean_storm: 2, live_concert: 2, desert_sunset: 1.5 },
  Disco: { live_concert: 3, neon_district: 2.5, vinyl_moment: 2 },
  'Lo-Fi': { cozy_studio: 3, rainy_city: 2.5, forest_path: 2, rooftop_sunset: 1.5 },
  Trap: { neon_district: 3, rainy_city: 2.5, artist_portrait: 2 },
  Synthwave: { neon_district: 3, space_station: 2.5, rooftop_sunset: 2 },
  Drill: { rainy_city: 3, neon_district: 2.5, artist_portrait: 2 }
};

function pickIllustration(rng, genreKey) {
  const bias = GENRE_ILLUSTRATION_BIAS[genreKey] || {};
  const weights = ILLUSTRATION_NAMES.map((name) => bias[name] ?? 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = rng() * total;
  for (let i = 0; i < ILLUSTRATION_NAMES.length; i++) {
    if (t < weights[i]) return ILLUSTRATION_NAMES[i];
    t -= weights[i];
  }
  return ILLUSTRATION_NAMES[0];
}

function drawIllustration(ctx, name, pal, noise, fbm, rng, W, H) {
  const fn = ILLUSTRATIONS[name];
  if (fn) fn(ctx, pal, noise, fbm, rng, W, H);
  applyPainterlyGrain(ctx, noise, fbm, W, H, 8 + rng() * 6);
}

module.exports = { ILLUSTRATIONS, ILLUSTRATION_NAMES, pickIllustration, drawIllustration };
