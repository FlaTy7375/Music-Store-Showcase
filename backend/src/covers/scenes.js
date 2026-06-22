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
function fillSky(ctx, pal, W, H, t = 0, b = 2) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[t]);
  g.addColorStop(1, pal[Math.min(pal.length - 1, b)]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
function glowDisc(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
  g.addColorStop(0, hexToRgba(color, 1));
  g.addColorStop(0.55, hexToRgba(color, 0.75));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
  ctx.fill();
}
function hills(ctx, pal, noise, fbm, rng, W, H, baseY, layers, amp, freq, phase) {
  for (let l = 0; l < layers; l++) {
    const y0 = baseY + l * H * 0.04;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 5) {
      ctx.lineTo(x, y0 + fbm(noise, x / W * (freq + l) + phase, l * 1.7, 3) * amp * (1 - l * 0.15));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = darken(pal[1 + (l % (pal.length - 1))], 0.45 + l * 0.12);
    ctx.fill();
  }
}
function perspectiveRoad(ctx, pal, rng, W, H, wet) {
  const vx = W * (0.45 + rng() * 0.1);
  ctx.fillStyle = darken(pal[1], wet ? 0.35 : 0.5);
  ctx.beginPath();
  ctx.moveTo(vx - W * 0.04, H);
  ctx.lineTo(vx - W * 0.28, H * 0.42);
  ctx.lineTo(vx + W * 0.28, H * 0.42);
  ctx.lineTo(vx + W * 0.04, H);
  ctx.closePath();
  ctx.fill();
  if (wet) {
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.25);
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      ctx.beginPath();
      ctx.moveTo(vx - W * (0.04 + t * 0.2), H * (1 - t * 0.5));
      ctx.lineTo(vx + W * (0.04 + t * 0.2), H * (1 - t * 0.5));
      ctx.stroke();
    }
  }
}

const SCENES = {
  lake(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * (0.65 + rng() * 0.2), H * (0.22 + rng() * 0.1), W * 0.09, pal[pal.length - 1]);
    hills(ctx, pal, noise, fbm, rng, W, H, H * 0.48, 3, H * 0.14, 2.2, rng() * 8);
    const waterY = H * 0.58;
    const wg = ctx.createLinearGradient(0, waterY, 0, H);
    wg.addColorStop(0, pal[2]);
    wg.addColorStop(1, darken(pal[1], 0.55));
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterY, W, H - waterY);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, waterY, W, (H - waterY) * 0.45);
    ctx.globalAlpha = 1;
  },

  meadow(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    glowDisc(ctx, W * (0.25 + rng() * 0.5), H * (0.2 + rng() * 0.12), W * 0.11, pal[pal.length - 1]);
    hills(ctx, pal, noise, fbm, rng, W, H, H * 0.55, 2, H * 0.09, 1.8, 2);
    ctx.fillStyle = pal[1];
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    for (let i = 0; i < 20 + rng() * 25; i++) {
      const fx = rng() * W, fy = H * (0.65 + rng() * 0.3);
      ctx.fillStyle = hexToRgba(pal[2 + (i % 2)], 0.5 + rng() * 0.4);
      ctx.fillRect(fx, fy, 2, 6 + rng() * 10);
    }
  },

  snowfield(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    ctx.fillStyle = '#eef2f8';
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
    hills(ctx, pal, noise, fbm, rng, W, H, H * 0.42, 2, H * 0.1, 2.5, 1);
    const trees = 8 + Math.floor(rng() * 10);
    for (let i = 0; i < trees; i++) {
      const tx = rng() * W, th = H * (0.08 + rng() * 0.14);
      ctx.fillStyle = darken(pal[1], 0.55);
      ctx.fillRect(tx - 2, H * 0.45 - th * 0.15, 4, th * 0.2);
      ctx.beginPath();
      ctx.moveTo(tx, H * 0.45 - th);
      ctx.lineTo(tx - th * 0.35, H * 0.45 - th * 0.2);
      ctx.lineTo(tx + th * 0.35, H * 0.45 - th * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  },

  barn(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.75, H * 0.25, W * 0.12, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    const bx = W * (0.35 + rng() * 0.25), bw = W * 0.28, bh = H * 0.22;
    const by = H * 0.68 - bh;
    ctx.fillStyle = darken(pal[2], 0.65);
    ctx.fillRect(bx, by + bh * 0.35, bw, bh * 0.65);
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.05, by + bh * 0.35);
    ctx.lineTo(bx + bw / 2, by);
    ctx.lineTo(bx + bw * 1.05, by + bh * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(bx + bw * 0.35, by + bh * 0.55, bw * 0.3, bh * 0.45);
  },

  misty_pier(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    const fog = ctx.createLinearGradient(0, H * 0.35, 0, H);
    fog.addColorStop(0, hexToRgba(pal[1], 0));
    fog.addColorStop(0.6, hexToRgba(pal[2], 0.55));
    fog.addColorStop(1, hexToRgba(pal[2], 0.85));
    ctx.fillStyle = pal[3] || pal[2];
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = darken(pal[1], 0.45);
    for (let i = 0; i < 12; i++) {
      const px = W * (0.15 + i * 0.06);
      ctx.fillRect(px, H * 0.55, W * 0.025, H * 0.17);
    }
    ctx.fillStyle = fog;
    ctx.fillRect(0, H * 0.3, W, H * 0.7);
  },

  cliff_coast(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.8, H * 0.22, W * 0.1, pal[pal.length - 1]);
    ctx.fillStyle = pal[2];
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.beginPath();
    ctx.moveTo(0, H * 0.55);
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, H * (0.45 + (x / W) * 0.2) + fbm(noise, x / W * 3, 0, 2) * H * 0.05);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  },

  cherry_path(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    perspectiveRoad(ctx, pal, rng, W, H, false);
    for (let i = 0; i < 14; i++) {
      const tx = rng() * W, ty = H * (0.35 + rng() * 0.35);
      ctx.fillStyle = hexToRgba(pal[2], 0.55 + rng() * 0.35);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(tx + Math.cos(a) * W * 0.025, ty + Math.sin(a) * W * 0.025, W * 0.012, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  sailboat(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    glowDisc(ctx, W * 0.7, H * 0.28, W * 0.09, pal[pal.length - 1]);
    const wy = H * 0.58;
    ctx.fillStyle = pal[2];
    ctx.fillRect(0, wy, W, H - wy);
    const bx = W * (0.3 + rng() * 0.35);
    ctx.fillStyle = darken(pal[0], 0.4);
    ctx.fillRect(bx, wy - H * 0.18, W * 0.008, H * 0.18);
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.9);
    ctx.beginPath();
    ctx.moveTo(bx, wy - H * 0.17);
    ctx.lineTo(bx + W * 0.12, wy - H * 0.05);
    ctx.lineTo(bx, wy - H * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.beginPath();
    ctx.ellipse(bx, wy + 2, W * 0.04, H * 0.015, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  rain_window(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(0, 0, W, H);
    const wx = W * 0.12, wy = H * 0.1, ww = W * 0.76, wh = H * 0.55;
    const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    g.addColorStop(0, pal[1]);
    g.addColorStop(1, darken(pal[2], 0.65));
    ctx.fillStyle = g;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = darken(pal[0], 0.25);
    ctx.lineWidth = W * 0.014;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh / 2);
    ctx.lineTo(wx + ww, wy + wh / 2);
    ctx.stroke();
    for (let i = 0; i < 60 + rng() * 80; i++) {
      ctx.strokeStyle = hexToRgba('#aaccff', 0.15 + rng() * 0.35);
      ctx.lineWidth = 1;
      const rx = wx + rng() * ww, ry = wy + rng() * wh;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 2, ry + 8 + rng() * 12);
      ctx.stroke();
    }
    ctx.fillStyle = darken(pal[0], 0.55);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
  },

  lofi_room(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.45);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    const dx = W * 0.12, dy = H * 0.18, dw = W * 0.35, dh = H * 0.32;
    ctx.fillStyle = pal[2];
    ctx.fillRect(dx, dy, dw, dh);
    glowDisc(ctx, dx + dw * 0.5, dy + dh * 0.4, dw * 0.35, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(W * 0.08, H * 0.58, W * 0.35, H * 0.12);
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.85);
    ctx.beginPath();
    ctx.arc(W * 0.78, H * 0.52, W * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(W * 0.76, H * 0.52, W * 0.04, H * 0.14);
  },

  jazz_club(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.25);
    ctx.fillRect(0, 0, W, H);
    const sx = W * (0.35 + rng() * 0.3);
    const spot = ctx.createRadialGradient(sx, H * 0.15, 0, sx, H * 0.35, W * 0.55);
    spot.addColorStop(0, hexToRgba(pal[pal.length - 1], 0.55));
    spot.addColorStop(1, hexToRgba(pal[pal.length - 1], 0));
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H * 0.65);
    ctx.fillStyle = darken(pal[1], 0.35);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = darken(pal[0], 0.15);
    for (let i = 0; i < 8; i++) ctx.fillRect(W * (0.08 + i * 0.11), H * 0.62, W * 0.04, H * 0.12);
    ctx.fillStyle = darken(pal[2], 0.45);
    ctx.beginPath();
    ctx.ellipse(sx, H * 0.52, W * 0.07, H * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(sx - W * 0.025, H * 0.52, W * 0.05, H * 0.18);
  },

  cafe(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 1, 3);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    for (let i = 0; i < 4; i++) {
      const tx = W * (0.12 + i * 0.22);
      ctx.fillStyle = darken(pal[2], 0.55);
      ctx.fillRect(tx, H * 0.62, W * 0.08, H * 0.02);
      ctx.fillRect(tx + W * 0.03, H * 0.48, W * 0.02, H * 0.14);
    }
    const win = ctx.createLinearGradient(W * 0.55, H * 0.15, W * 0.55, H * 0.5);
    win.addColorStop(0, hexToRgba(pal[0], 0.9));
    win.addColorStop(1, hexToRgba(pal[2], 0.7));
    ctx.fillStyle = win;
    ctx.fillRect(W * 0.55, H * 0.15, W * 0.35, H * 0.35);
    glowDisc(ctx, W * 0.72, H * 0.32, W * 0.08, pal[pal.length - 1]);
  },

  studio(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.3);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(W * 0.08, H * 0.52, W * 0.55, H * 0.14);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = hexToRgba(pal[3] || pal[2], 0.4 + (i % 3) * 0.15);
      ctx.fillRect(W * (0.1 + i * 0.04), H * 0.54, W * 0.025, H * 0.025);
    }
    const meters = 6;
    for (let m = 0; m < meters; m++) {
      ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.5 + rng() * 0.4);
      ctx.fillRect(W * (0.72 + m * 0.04), H * 0.28 + rng() * H * 0.08, W * 0.015, H * 0.12 + rng() * H * 0.08);
    }
  },

  microphone(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(0, 0, W, H);
    glowDisc(ctx, W / 2, H * 0.38, W * 0.22, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.35);
    ctx.fillRect(W * 0.47, H * 0.38, W * 0.06, H * 0.32);
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.32, W * 0.07, H * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal[pal.length - 1];
    ctx.lineWidth = W * 0.008;
    ctx.beginPath();
    ctx.moveTo(W * 0.35, H * 0.72);
    ctx.lineTo(W * 0.65, H * 0.72);
    ctx.stroke();
  },

  guitar(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.4);
    ctx.fillRect(0, 0, W, H);
    glowDisc(ctx, W * 0.55, H * 0.35, W * 0.25, pal[pal.length - 1]);
    ctx.save();
    ctx.translate(W * 0.45, H * 0.55);
    ctx.rotate(-0.35);
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.14, H * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(-W * 0.015, -H * 0.32, W * 0.03, H * 0.32);
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.5);
    ctx.lineWidth = 1;
    for (let s = 0; s < 5; s++) ctx.strokeRect(-W * 0.1 + s * W * 0.02, -H * 0.28, W * 0.008, H * 0.22);
    ctx.restore();
  },

  piano(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    const ky = H * 0.48, kw = W * 0.65, kx = W * 0.18;
    ctx.fillStyle = '#ddd8d0';
    ctx.fillRect(kx, ky, kw, H * 0.14);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 7 === 0 ? darken(pal[2], 0.7) : '#f5f0ea';
      ctx.fillRect(kx + (kw / 14) * i, ky, kw / 14 - 1, H * 0.14);
    }
    for (let b = 0; b < 10; b++) {
      if (b % 2 === 0) continue;
      ctx.fillStyle = darken(pal[0], 0.25);
      ctx.fillRect(kx + (kw / 14) * b + kw / 28, ky, kw / 14, H * 0.085);
    }
    glowDisc(ctx, kx + kw * 0.5, ky, W * 0.15, pal[pal.length - 1]);
  },

  headphones(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.4);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.7, W, H * 0.3);
    const cx = W / 2, cy = H * 0.42, r = W * 0.16;
    ctx.strokeStyle = darken(pal[2], 0.55);
    ctx.lineWidth = W * 0.025;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 0.05);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = darken(pal[2], 0.45);
      ctx.beginPath();
      ctx.ellipse(cx + side * r * 0.95, cy, W * 0.07, H * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.35);
      ctx.beginPath();
      ctx.ellipse(cx + side * r * 0.95, cy, W * 0.045, H * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  street(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    perspectiveRoad(ctx, pal, rng, W, H, rng() < 0.5);
    const rows = 2;
    for (let row = 0; row < rows; row++) {
      let x = -5;
      const shade = row === 0 ? 0.55 : 0.35;
      const top = H * (0.38 + row * 0.08);
      while (x < W) {
        const bw = W * (0.07 + rng() * 0.08);
        const bh = (H - top) * (0.4 + rng() * 0.55);
        ctx.fillStyle = darken(pal[1], shade);
        ctx.fillRect(x, H - bh, bw, bh);
        x += bw + W * 0.015;
      }
    }
  },

  neon_alley(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.2);
    ctx.fillRect(0, 0, W, H);
    perspectiveRoad(ctx, pal, rng, W, H, true);
    ctx.fillStyle = darken(pal[1], 0.35);
    ctx.fillRect(0, 0, W * 0.22, H);
    ctx.fillRect(W * 0.78, 0, W * 0.22, H);
    for (let i = 0; i < 5; i++) {
      const col = pal[1 + (i % (pal.length - 1))];
      ctx.fillStyle = hexToRgba(col, 0.75);
      ctx.fillRect(W * (0.05 + rng() * 0.15), H * (0.15 + i * 0.12), W * 0.12, H * 0.025);
      glowDisc(ctx, W * (0.1 + rng() * 0.1), H * (0.2 + i * 0.12), W * 0.06, col);
    }
  },

  subway(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.3);
    ctx.fillRect(0, 0, W, H);
    perspectiveRoad(ctx, pal, rng, W, H, false);
    ctx.fillStyle = darken(pal[1], 0.4);
    ctx.fillRect(0, 0, W * 0.08, H);
    ctx.fillRect(W * 0.92, 0, W * 0.08, H);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.55 + rng() * 0.35);
      ctx.beginPath();
      ctx.arc(W / 2, H * (0.35 + i * 0.07), W * 0.015, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  rooftop(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.65, H * 0.28, W * 0.14, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
    let x = 0;
    while (x < W) {
      const bw = W * (0.08 + rng() * 0.12);
      const bh = H * (0.15 + rng() * 0.35);
      ctx.fillStyle = darken(pal[2], 0.4 + rng() * 0.2);
      ctx.fillRect(x, H * 0.58 - bh, bw, bh);
      x += bw + W * 0.01;
    }
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.58, W, H * 0.08);
  },

  highway(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.55);
    ctx.fillRect(0, 0, W, H * 0.55);
    ctx.fillStyle = darken(pal[1], 0.4);
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    perspectiveRoad(ctx, pal, rng, W, H, false);
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.85);
    ctx.lineWidth = W * 0.006;
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      ctx.beginPath();
      ctx.moveTo(W / 2 - W * (0.02 + t * 0.08), H * (1 - t * 0.45));
      ctx.lineTo(W / 2 + W * (0.02 + t * 0.08), H * (1 - t * 0.45));
      ctx.stroke();
    }
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = hexToRgba(pal[2], 0.7);
      ctx.fillRect(W * (0.15 + c * 0.2), H * (0.62 + rng() * 0.08), W * 0.06, H * 0.025);
    }
  },

  bridge(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    const fog = ctx.createLinearGradient(0, H * 0.5, 0, H);
    fog.addColorStop(0, hexToRgba(pal[2], 0.2));
    fog.addColorStop(1, hexToRgba(pal[2], 0.75));
    ctx.fillStyle = pal[2];
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
    ctx.strokeStyle = darken(pal[1], 0.45);
    ctx.lineWidth = W * 0.012;
    ctx.beginPath();
    ctx.moveTo(W * 0.1, H * 0.55);
    ctx.quadraticCurveTo(W / 2, H * 0.25, W * 0.9, H * 0.55);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = W * (0.1 + t * 0.8);
      const y = H * (0.55 - Math.sin(t * Math.PI) * 0.28);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, H * 0.65);
      ctx.stroke();
    }
    ctx.fillStyle = fog;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
  },

  campfire(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.55);
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.2 + rng() * 0.5})`;
      ctx.fillRect(rng() * W, rng() * H * 0.5, 1.5, 1.5);
    }
    ctx.fillStyle = darken(pal[1], 0.35);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    glowDisc(ctx, W / 2, H * 0.62, W * 0.12, pal[pal.length - 1]);
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.9);
    ctx.beginPath();
    ctx.moveTo(W / 2, H * 0.52);
    ctx.lineTo(W / 2 - W * 0.05, H * 0.65);
    ctx.lineTo(W / 2 + W * 0.05, H * 0.65);
    ctx.closePath();
    ctx.fill();
  },

  underwater(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(1, darken(pal[1], 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = hexToRgba('#ffffff', 0.08 + rng() * 0.08);
      ctx.lineWidth = W * (0.02 + rng() * 0.03);
      ctx.beginPath();
      ctx.moveTo(W * (0.2 + i * 0.12), 0);
      ctx.lineTo(W * (0.25 + i * 0.1), H);
      ctx.stroke();
    }
    ctx.fillStyle = hexToRgba(pal[2], 0.45);
    ctx.beginPath();
    ctx.ellipse(W * 0.35, H * 0.55, W * 0.08, H * 0.04, -0.3, 0, Math.PI * 2);
    ctx.fill();
  },

  savanna(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.75, H * 0.22, W * 0.13, pal[pal.length - 1]);
    ctx.fillStyle = pal[1];
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    const ax = W * (0.55 + rng() * 0.2);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(ax - 3, H * 0.38, 6, H * 0.24);
    ctx.fillStyle = darken(pal[2], 0.65);
    ctx.beginPath();
    ctx.arc(ax, H * 0.35, W * 0.09, 0, Math.PI * 2);
    ctx.fill();
  },

  lighthouse(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    ctx.fillStyle = pal[2];
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    const lx = W * (0.55 + rng() * 0.2);
    ctx.fillStyle = '#e8e4dc';
    ctx.fillRect(lx - W * 0.04, H * 0.32, W * 0.08, H * 0.36);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(lx - W * 0.055, H * 0.3, W * 0.11, H * 0.04);
    glowDisc(ctx, lx, H * 0.32, W * 0.1, pal[pal.length - 1]);
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.25);
    ctx.beginPath();
    ctx.moveTo(lx, H * 0.32);
    ctx.lineTo(W, H * 0.45);
    ctx.lineTo(W, H * 0.55);
    ctx.lineTo(lx, H * 0.38);
    ctx.fill();
  },

  train(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.fillRect(W * 0.05, H * 0.58, W * 0.55, H * 0.14);
    for (let w = 0; w < 5; w++) {
      ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.45 + rng() * 0.35);
      ctx.fillRect(W * (0.08 + w * 0.1), H * 0.6, W * 0.06, H * 0.06);
    }
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(W * 0.58, H * 0.55, W * 0.18, H * 0.17);
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.7);
    ctx.fillRect(W * 0.6, H * 0.57, W * 0.04, H * 0.04);
  },

  dancer(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 1, 3);
    glowDisc(ctx, W / 2, H * 0.35, W * 0.28, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[0], 0.2);
    ctx.fillRect(0, H * 0.75, W, H * 0.25);
    const cx = W / 2;
    ctx.strokeStyle = darken(pal[0], 0.15);
    ctx.lineWidth = W * 0.035;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, H * 0.42);
    ctx.lineTo(cx - W * 0.12, H * 0.55);
    ctx.moveTo(cx, H * 0.42);
    ctx.lineTo(cx + W * 0.15, H * 0.48);
    ctx.moveTo(cx, H * 0.55);
    ctx.lineTo(cx - W * 0.08, H * 0.78);
    ctx.moveTo(cx, H * 0.55);
    ctx.lineTo(cx + W * 0.1, H * 0.76);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, H * 0.36, W * 0.05, 0, Math.PI * 2);
    ctx.fill();
  },

  vineyard(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.3, H * 0.25, W * 0.1, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
    for (let row = 0; row < 6; row++) {
      const ry = H * (0.55 + row * 0.025);
      ctx.strokeStyle = darken(pal[2], 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, ry + fbm(noise, x / W * 4 + row, row, 2) * 4);
      ctx.stroke();
    }
  },

  market(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    for (let i = 0; i < 6; i++) {
      const sx = W * (0.05 + i * 0.15);
      ctx.fillStyle = hexToRgba(pal[2 + (i % 2)], 0.75);
      ctx.beginPath();
      ctx.moveTo(sx, H * 0.55);
      ctx.lineTo(sx + W * 0.06, H * 0.45);
      ctx.lineTo(sx + W * 0.12, H * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = darken(pal[2], 0.55);
      ctx.fillRect(sx, H * 0.55, W * 0.12, H * 0.13);
    }
  },

  canyon(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W / 2, H * 0.18, W * 0.08, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 5) ctx.lineTo(x, H * 0.55 + fbm(noise, x / W * 2, 0, 3) * H * 0.08);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.beginPath();
    ctx.moveTo(W * 0.15, H);
    ctx.lineTo(W * 0.35, H * 0.35);
    ctx.lineTo(W * 0.55, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darken(pal[1], 0.65);
    ctx.beginPath();
    ctx.moveTo(W * 0.45, H);
    ctx.lineTo(W * 0.65, H * 0.3);
    ctx.lineTo(W * 0.85, H);
    ctx.closePath();
    ctx.fill();
  },

  greenhouse(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.7, W, H * 0.3);
    ctx.strokeStyle = hexToRgba(pal[2], 0.65);
    ctx.lineWidth = W * 0.008;
    const gx = W * 0.2, gy = H * 0.35, gw = W * 0.6, gh = H * 0.35;
    ctx.strokeRect(gx, gy, gw, gh);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (gw / 4) * i, gy);
      ctx.lineTo(gx + (gw / 4) * i, gy + gh);
      ctx.stroke();
    }
    ctx.fillStyle = hexToRgba(pal[3] || pal[2], 0.45);
    for (let p = 0; p < 12; p++) {
      ctx.fillRect(gx + rng() * gw, gy + gh * 0.4 + rng() * gh * 0.45, 4, 10 + rng() * 12);
    }
  },

  tulip_field(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.5, H * 0.22, W * 0.12, pal[pal.length - 1]);
    ctx.fillStyle = pal[1];
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
    for (let i = 0; i < 35 + rng() * 30; i++) {
      const fx = rng() * W, fy = H * (0.58 + rng() * 0.35);
      ctx.strokeStyle = darken(pal[2], 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 8 - rng() * 14);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(pal[2 + (i % 3)], 0.75);
      ctx.beginPath();
      ctx.ellipse(fx, fy - 10 - rng() * 12, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  airplane(ctx, pal, noise, fbm, rng, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.6, pal[1]);
    g.addColorStop(1, pal[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = hexToRgba('#ffffff', 0.35 + rng() * 0.35);
      ctx.beginPath();
      ctx.ellipse(rng() * W, H * (0.1 + rng() * 0.35), W * (0.08 + rng() * 0.12), H * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = darken(pal[2], 0.55);
    ctx.beginPath();
    ctx.moveTo(W * 0.15, H * 0.55);
    ctx.lineTo(W * 0.85, H * 0.48);
    ctx.lineTo(W * 0.82, H * 0.58);
    ctx.closePath();
    ctx.fill();
  },

  motorcycle(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    perspectiveRoad(ctx, pal, rng, W, H, false);
    const mx = W * 0.42, my = H * 0.62;
    ctx.strokeStyle = darken(pal[0], 0.25);
    ctx.lineWidth = W * 0.025;
    ctx.beginPath();
    ctx.arc(mx - W * 0.08, my, W * 0.07, 0, Math.PI * 2);
    ctx.arc(mx + W * 0.08, my, W * 0.07, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = darken(pal[2], 0.5);
    ctx.fillRect(mx - W * 0.1, my - H * 0.08, W * 0.2, H * 0.04);
  },

  orchestra(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(0, 0, W, H);
    glowDisc(ctx, W / 2, H * 0.22, W * 0.35, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(0, H * 0.68, W, H * 0.32);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = darken(pal[0], 0.2 + rng() * 0.15);
      ctx.beginPath();
      ctx.arc(W * (0.1 + i * 0.08), H * (0.55 + rng() * 0.08), W * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = darken(pal[0], 0.15);
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.42, W * 0.04, H * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  saxophone(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.38);
    ctx.fillRect(0, 0, W, H);
    glowDisc(ctx, W * 0.55, H * 0.35, W * 0.2, pal[pal.length - 1]);
    ctx.strokeStyle = pal[pal.length - 1];
    ctx.lineWidth = W * 0.018;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.35, H * 0.72);
    ctx.quadraticCurveTo(W * 0.55, H * 0.35, W * 0.65, H * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.65, H * 0.28, W * 0.045, 0, Math.PI * 2);
    ctx.stroke();
  },

  castle(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    glowDisc(ctx, W * 0.7, H * 0.22, W * 0.1, pal[pal.length - 1]);
    hills(ctx, pal, noise, fbm, rng, W, H, H * 0.58, 1, H * 0.06, 1.5, 0);
    const cx = W * (0.4 + rng() * 0.2);
    ctx.fillStyle = darken(pal[1], 0.45);
    ctx.fillRect(cx - W * 0.12, H * 0.45, W * 0.24, H * 0.2);
    for (const t of [-0.08, 0.08]) {
      ctx.fillRect(cx + W * t - W * 0.03, H * 0.35, W * 0.06, H * 0.12);
      ctx.beginPath();
      ctx.moveTo(cx + W * t - W * 0.035, H * 0.35);
      ctx.lineTo(cx + W * t, H * 0.28);
      ctx.lineTo(cx + W * t + W * 0.035, H * 0.35);
      ctx.fill();
    }
  },

  boxing(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.3);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.65);
    ctx.lineWidth = W * 0.008;
    ctx.strokeRect(W * 0.15, H * 0.2, W * 0.7, H * 0.55);
    ctx.strokeRect(W * 0.15, H * 0.35, W * 0.7, H * 0.025);
    glowDisc(ctx, W / 2, H * 0.15, W * 0.25, pal[pal.length - 1]);
    ctx.fillStyle = darken(pal[0], 0.15);
    ctx.beginPath();
    ctx.arc(W * 0.38, H * 0.48, W * 0.04, 0, Math.PI * 2);
    ctx.arc(W * 0.62, H * 0.48, W * 0.04, 0, Math.PI * 2);
    ctx.fill();
  },

  library(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.4);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.5);
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
    for (let col = 0; col < 5; col++) {
      const sx = W * (0.08 + col * 0.17);
      for (let row = 0; row < 5; row++) {
        ctx.fillStyle = hexToRgba(pal[2 + ((col + row) % 2)], 0.55 + rng() * 0.3);
        ctx.fillRect(sx, H * (0.22 + row * 0.08), W * 0.12, H * 0.06);
      }
    }
    glowDisc(ctx, W * 0.75, H * 0.35, W * 0.08, pal[pal.length - 1]);
  },

  dj_deck(ctx, pal, noise, fbm, rng, W, H) {
    ctx.fillStyle = darken(pal[0], 0.35);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = darken(pal[1], 0.48);
    ctx.fillRect(W * 0.1, H * 0.55, W * 0.8, H * 0.18);
    for (const dx of [0.28, 0.62]) {
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(W * dx, H * 0.58, W * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.55);
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        ctx.arc(W * dx, H * 0.58, W * 0.02 + g * W * 0.012, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  },

  rainbow_field(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 1);
    ctx.fillStyle = pal[1];
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    const cx = W / 2, cy = H * 0.72, R = W * 0.45;
    const bands = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];
    for (let i = 0; i < bands.length; i++) {
      ctx.strokeStyle = hexToRgba(bands[i], 0.45);
      ctx.lineWidth = W * 0.025;
      ctx.beginPath();
      ctx.arc(cx, cy, R - i * W * 0.028, Math.PI, 0);
      ctx.stroke();
    }
  },

  fog_forest(ctx, pal, noise, fbm, rng, W, H) {
    fillSky(ctx, pal, W, H, 0, 2);
    ctx.fillStyle = darken(pal[1], 0.55);
    ctx.fillRect(0, H * 0.6, W, H * 0.4);
    const trunks = 10 + Math.floor(rng() * 12);
    for (let i = 0; i < trunks; i++) {
      const tx = rng() * W, th = H * (0.2 + rng() * 0.25);
      ctx.fillStyle = darken(pal[0], 0.35);
      ctx.fillRect(tx, H * 0.6 - th, W * 0.015, th);
      ctx.fillStyle = hexToRgba(pal[2], 0.45);
      ctx.beginPath();
      ctx.arc(tx, H * 0.6 - th, W * (0.04 + rng() * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    const fog = ctx.createLinearGradient(0, H * 0.35, 0, H);
    fog.addColorStop(0, hexToRgba(pal[1], 0));
    fog.addColorStop(1, hexToRgba(pal[2], 0.7));
    ctx.fillStyle = fog;
    ctx.fillRect(0, H * 0.3, W, H * 0.7);
  }
};

const SCENE_NAMES = Object.keys(SCENES);

function drawScene(ctx, name, pal, noise, fbm, rng, W, H) {
  const fn = SCENES[name];
  if (fn) fn(ctx, pal, noise, fbm, rng, W, H);
}

module.exports = { SCENES, SCENE_NAMES, drawScene };
