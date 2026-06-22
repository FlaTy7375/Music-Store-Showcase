const { createCanvas } = require('canvas');

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function lerpHex(a, b, t) {
  const c1 = hexToRgb(a);
  const c2 = hexToRgb(b);
  const m = (i) => Math.round(c1[i] + (c2[i] - c1[i]) * t);
  return `#${[m(0), m(1), m(2)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function ridgePoints(W, baseY, rng, segments, amp) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    pts.push({
      x: (i / segments) * W,
      y: baseY - (0.04 + rng() * amp) * baseY
    });
  }
  return pts;
}

function traceRidge(ctx, W, H, pts) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
  }
  ctx.lineTo(W, pts[pts.length - 1].y);
  ctx.lineTo(W, H);
  ctx.closePath();
}

function addSoftClouds(ctx, W, H, rng, topY = H * 0.5) {
  const cloudN = 3 + (rng() * 3 | 0);
  ctx.save();
  ctx.filter = `blur(${10 + rng() * 8}px)`;
  for (let i = 0; i < cloudN; i++) {
    const cx = rng() * W;
    const cy = rng() * topY * 0.8;
    const rw = W * (0.1 + rng() * 0.16);
    const rh = H * (0.025 + rng() * 0.04);
    ctx.fillStyle = rgba('#ffffff', 0.1 + rng() * 0.14);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + rw * 0.35, cy - rh * 0.3, rw * 0.65, rh * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSky(ctx, W, H, pal, rng, { horizon = 0.52, sunX = 0.62, sunY = 0.22, warm = 0.5 } = {}) {
  const hY = H * horizon;
  const zenith = lerpHex(pal[0], '#0a1628', 0.35);
  const mid = lerpHex(pal[1], '#4a7ab0', 0.25);
  const glow = lerpHex(pal[2], warm > 0.5 ? '#f0c090' : '#c8d8e8', 0.45);

  const sky = ctx.createLinearGradient(0, 0, 0, hY);
  sky.addColorStop(0, zenith);
  sky.addColorStop(0.55, mid);
  sky.addColorStop(1, glow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, hY);

  const sx = W * sunX;
  const sy = H * sunY;
  const sunCore = ctx.createRadialGradient(sx, sy, H * 0.04, sx, sy, H * 0.18);
  sunCore.addColorStop(0, rgba(pal[pal.length - 1], 0.85));
  sunCore.addColorStop(0.4, rgba(pal[pal.length - 1], 0.35));
  sunCore.addColorStop(1, rgba(pal[pal.length - 1], 0));
  ctx.fillStyle = sunCore;
  ctx.fillRect(0, 0, W, hY);

  const halo = ctx.createRadialGradient(sx, sy, H * 0.05, sx, sy, H * 0.38);
  halo.addColorStop(0, rgba(pal[pal.length - 1], 0.35));
  halo.addColorStop(1, rgba(pal[pal.length - 1], 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, hY);

  addSoftClouds(ctx, W, H, rng, hY);
}

function addForestMist(ctx, W, H) {
  const mist = ctx.createLinearGradient(0, H * 0.35, 0, H * 0.75);
  mist.addColorStop(0, rgba('#e8eef4', 0));
  mist.addColorStop(0.5, rgba('#d8e4ec', 0.4));
  mist.addColorStop(1, rgba('#c8d4dc', 0.55));
  ctx.fillStyle = mist;
  ctx.fillRect(0, H * 0.3, W, H * 0.5);
}

function addRainStreaks(ctx, W, H, rng, count = 60) {
  ctx.strokeStyle = rgba('#c8d8e8', 0.14);
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const x = rng() * W;
    const y = rng() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 2, y + 8 + rng() * 8);
    ctx.stroke();
  }
}

function drawMountainLayer(ctx, W, H, pal, rng, baseY, amp, blur, alpha, lightFrom) {
  const pts = ridgePoints(W, baseY, rng, 10 + (rng() * 4 | 0), amp);
  traceRidge(ctx, W, H, pts);

  const grad = ctx.createLinearGradient(0, baseY - H * amp, 0, H);
  const top = lerpHex(pal[2], '#eef2f8', lightFrom * 0.35);
  const mid = lerpHex(pal[1], pal[0], 0.35);
  const foot = pal[0];
  grad.addColorStop(0, rgba(top, alpha));
  grad.addColorStop(0.45, rgba(mid, alpha));
  grad.addColorStop(1, rgba(foot, alpha));

  ctx.filter = blur > 0 ? `blur(${blur}px)` : 'none';
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.filter = 'none';
}

function drawWater(ctx, W, H, pal, waterY, skyHorizon, rng) {
  const grad = ctx.createLinearGradient(0, waterY, 0, H);
  grad.addColorStop(0, lerpHex(pal[2], pal[1], 0.35));
  grad.addColorStop(0.5, lerpHex(pal[1], pal[0], 0.45));
  grad.addColorStop(1, pal[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, W, H - waterY);

  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.translate(0, waterY * 2);
  ctx.scale(1, -1);
  const refGrad = ctx.createLinearGradient(0, 0, 0, waterY);
  refGrad.addColorStop(0, rgba(pal[2], 0.6));
  refGrad.addColorStop(0.6, rgba(pal[1], 0.25));
  refGrad.addColorStop(1, rgba(pal[0], 0));
  ctx.fillStyle = refGrad;
  ctx.fillRect(0, 0, W, waterY);
  ctx.restore();

  ctx.strokeStyle = rgba('#ffffff', 0.08);
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const y = waterY + (i / 12) * (H - waterY) * 0.85;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const w = Math.sin(x * 0.025 + i * 0.8 + rng() * 2) * 3;
      if (x === 0) ctx.moveTo(x, y + w);
      else ctx.lineTo(x, y + w);
    }
    ctx.stroke();
  }
}

function drawForestLayer(ctx, W, H, pal, rng, floorY, depth, trees) {
  const blur = depth * 6;
  const alpha = 0.55 + (1 - depth) * 0.45;
  ctx.filter = blur > 0 ? `blur(${blur}px)` : 'none';

  for (let t = 0; t < trees; t++) {
    const cx = (t / trees) * W + rng() * (W / trees) * 0.6;
    const th = H * (0.12 + rng() * (0.18 - depth * 0.06));
    const tw = th * (0.35 + rng() * 0.25);
    const top = floorY - th * (0.85 + depth * 0.15);

    const canopy = ctx.createRadialGradient(cx, top + th * 0.2, tw * 0.1, cx, top, tw);
    canopy.addColorStop(0, rgba(lerpHex(pal[2], '#1a3a22', depth * 0.4), alpha));
    canopy.addColorStop(1, rgba(lerpHex(pal[1], '#0a1a10', depth * 0.5), alpha * 0.2));
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.ellipse(cx, top, tw, th * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgba(lerpHex(pal[0], '#2a1810', 0.3), alpha);
    ctx.fillRect(cx - tw * 0.08, top, tw * 0.16, floorY - top);
  }
  ctx.filter = 'none';
}

function drawCity(ctx, W, H, pal, rng, groundY, count) {
  const fog = ctx.createLinearGradient(0, groundY - H * 0.35, 0, groundY);
  fog.addColorStop(0, rgba(pal[1], 0));
  fog.addColorStop(1, rgba(pal[1], 0.35));
  ctx.fillStyle = fog;
  ctx.fillRect(0, groundY - H * 0.35, W, H * 0.35);

  const bw = W / count;
  for (let i = 0; i < count; i++) {
    const x = i * bw + rng() * bw * 0.15;
    const w = bw * (0.65 + rng() * 0.35);
    const h = H * (0.12 + rng() * 0.38);
    const y = groundY - h;
    const shade = 0.25 + rng() * 0.45;

    const bGrad = ctx.createLinearGradient(x, y, x + w, y);
    bGrad.addColorStop(0, rgba(lerpHex(pal[0], '#000000', shade), 1));
    bGrad.addColorStop(0.5, rgba(lerpHex(pal[1], pal[0], 0.3), 1));
    bGrad.addColorStop(1, rgba(lerpHex(pal[0], '#000000', shade + 0.15), 1));
    ctx.fillStyle = bGrad;
    ctx.fillRect(x, y, w, h);

    const rows = Math.max(2, (h / 18) | 0);
    const cols = Math.max(2, (w / 14) | 0);
    for (let r = 1; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        if (rng() > 0.42) continue;
        const wx = x + (c / cols) * w + 2;
        const wy = y + (r / rows) * h + 2;
        const lit = rng() > 0.45;
        ctx.fillStyle = rgba(lit ? pal[pal.length - 1] : '#8899aa', lit ? 0.75 : 0.25);
        ctx.fillRect(wx, wy, 4, 5);
      }
    }
  }

  const wet = ctx.createLinearGradient(0, groundY, 0, H);
  wet.addColorStop(0, rgba(pal[0], 0.85));
  wet.addColorStop(1, rgba(pal[0], 1));
  ctx.fillStyle = wet;
  ctx.fillRect(0, groundY, W, H - groundY);
}

function drawDunes(ctx, W, H, pal, rng, baseY) {
  for (let layer = 0; layer < 3; layer++) {
    const y = baseY + layer * H * 0.04;
    const pts = ridgePoints(W, y, rng, 8, 0.08 + layer * 0.04);
    traceRidge(ctx, W, H, pts);
    const g = ctx.createLinearGradient(0, y - H * 0.12, 0, H);
    g.addColorStop(0, lerpHex(pal[2], pal[pal.length - 1], 0.35 + layer * 0.1));
    g.addColorStop(1, lerpHex(pal[1], pal[0], 0.2 + layer * 0.15));
    ctx.fillStyle = g;
    ctx.fill();
  }
}

function drawAurora(ctx, W, H, pal, rng, horizon) {
  const hY = H * horizon;
  ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 4; band++) {
    ctx.filter = `blur(${14 + rng() * 12}px)`;
    ctx.beginPath();
    const y0 = hY * (0.25 + band * 0.08);
    ctx.moveTo(0, y0);
    for (let x = 0; x <= W; x += 20) {
      const y = y0 + Math.sin(x * 0.008 + band * 1.2 + rng()) * H * 0.06;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, hY);
    ctx.lineTo(0, hY);
    ctx.closePath();
    const ag = ctx.createLinearGradient(0, y0 - H * 0.1, 0, hY);
    ag.addColorStop(0, rgba(pal[pal.length - 1], 0.55));
    ag.addColorStop(0.5, rgba(pal[2], 0.35));
    ag.addColorStop(1, rgba(pal[1], 0));
    ctx.fillStyle = ag;
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-over';
}

function finishCover(ctx, W, H, pal, rng) {
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.72);
  vig.addColorStop(0, rgba('#000000', 0));
  vig.addColorStop(1, rgba('#000000', 0.42));
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.06 + rng() * 0.04;
  ctx.fillStyle = lerpHex(pal[1], pal[2], rng());
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const SCENES = {
  mountain_lake(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.48, sunX: 0.35 + rng() * 0.3, warm: 0.6 });
    const h1 = H * (0.52 + rng() * 0.04);
    drawMountainLayer(ctx, W, H, pal, rng, h1, 0.22, 10, 0.55, 0.8);
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.58, 0.16, 4, 0.85, 0.5);
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.62, 0.1, 0, 1, 0.3);
    drawWater(ctx, W, H, pal, H * 0.64, 0.48, rng);
  },

  ocean_sunset(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.5, sunX: 0.5, sunY: 0.28, warm: 0.95 });
    const seaY = H * 0.52;
    drawWater(ctx, W, H, pal, seaY, 0.5, rng);
    ctx.fillStyle = rgba(pal[pal.length - 1], 0.15);
    ctx.fillRect(0, seaY, W, (H - seaY) * 0.4);
  },

  forest_mist(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.38, sunX: 0.7, sunY: 0.18, warm: 0.55 });
    const floor = H * 0.78;
    drawForestLayer(ctx, W, H, pal, rng, floor, 0.85, 14);
    drawForestLayer(ctx, W, H, pal, rng, floor * 0.98, 0.5, 18);
    drawForestLayer(ctx, W, H, pal, rng, floor, 0.1, 22);

    addForestMist(ctx, W, H);
  },

  city_twilight(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.42, sunX: 0.85, sunY: 0.32, warm: 0.7 });
    drawCity(ctx, W, H, pal, rng, H * 0.72, 14 + (rng() * 6 | 0));
  },

  desert_dunes(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.4, sunX: 0.55, warm: 0.9 });
    drawDunes(ctx, W, H, pal, rng, H * 0.55);
  },

  snow_alps(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.44, sunX: 0.72, warm: 0.25 });
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.5, 0.28, 12, 0.5, 1);
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.56, 0.2, 5, 0.9, 0.7);
    const pts = ridgePoints(W, H * 0.6, rng, 12, 0.12);
    traceRidge(ctx, W, H, pts);
    const snow = ctx.createLinearGradient(0, H * 0.45, 0, H);
    snow.addColorStop(0, '#f4f8fc');
    snow.addColorStop(0.35, lerpHex(pal[2], '#ffffff', 0.6));
    snow.addColorStop(1, lerpHex(pal[1], pal[0], 0.3));
    ctx.fillStyle = snow;
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.25);
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
  },

  rainy_street(ctx, pal, rng, W, H) {
    ctx.fillStyle = lerpHex(pal[0], pal[1], 0.4);
    ctx.fillRect(0, 0, W, H);
    drawSky(ctx, W, H, pal, rng, { horizon: 0.45, sunX: 0.5, warm: 0.15 });
    drawCity(ctx, W, H, pal, rng, H * 0.7, 16);
    ctx.strokeStyle = rgba('#c8d8e8', 0.15);
    for (let i = 0; i < 80; i++) {
      const x = rng() * W;
      const y = rng() * H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 10 + rng() * 8);
      ctx.stroke();
    }
  },

  aurora_night(ctx, pal, rng, W, H) {
    ctx.fillStyle = lerpHex(pal[0], '#020610', 0.5);
    ctx.fillRect(0, 0, W, H);
    drawAurora(ctx, W, H, pal, rng, 0.62);
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.68, 0.08, 0, 1, 0);
  },

  golden_field(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.42, sunX: 0.45, warm: 0.85 });
    const fieldY = H * 0.48;
    const fg = ctx.createLinearGradient(0, fieldY, 0, H);
    fg.addColorStop(0, lerpHex(pal[2], pal[pal.length - 1], 0.4));
    fg.addColorStop(0.5, lerpHex(pal[1], pal[2], 0.35));
    fg.addColorStop(1, lerpHex(pal[0], pal[1], 0.25));
    ctx.fillStyle = fg;
    ctx.fillRect(0, fieldY, W, H - fieldY);

    ctx.strokeStyle = rgba(lerpHex(pal[1], '#8a7020', 0.3), 0.35);
    ctx.lineWidth = 1;
    for (let row = 0; row < 40; row++) {
      const y = fieldY + (row / 40) * (H - fieldY);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const o = Math.sin(x * 0.04 + row * 0.3) * 2;
        if (x === 0) ctx.moveTo(x, y + o);
        else ctx.lineTo(x, y + o);
      }
      ctx.stroke();
    }
  },

  coastal_cliffs(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.36, sunX: 0.78, warm: 0.65 });
    const seaY = H * 0.58;
    drawWater(ctx, W, H, pal, seaY, 0.36, rng);
    drawMountainLayer(ctx, W, H, pal, rng, seaY - H * 0.02, 0.14, 2, 1, 0.4);
  },

  autumn_river(ctx, pal, rng, W, H) {
    drawSky(ctx, W, H, pal, rng, { horizon: 0.4, warm: 0.8 });
    const bank = H * 0.58;
    for (let t = 0; t < 20; t++) {
      const cx = (t / 20) * W + rng() * 30;
      const col = rng() > 0.5 ? pal[pal.length - 1] : (rng() > 0.5 ? pal[2] : pal[1]);
      ctx.fillStyle = rgba(col, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx, bank - H * 0.08 - rng() * H * 0.06, 22 + rng() * 18, 28 + rng() * 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(lerpHex(pal[0], '#3a2010', 0.4), 1);
      ctx.fillRect(cx - 3, bank - H * 0.05, 6, H * 0.08);
    }
    drawWater(ctx, W, H, pal, bank + H * 0.02, 0.4, rng);
  },

  starry_hills(ctx, pal, rng, W, H) {
    ctx.fillStyle = lerpHex(pal[0], '#050814', 0.6);
    ctx.fillRect(0, 0, W, H * 0.55);
    for (let i = 0; i < 120; i++) {
      const x = rng() * W;
      const y = rng() * H * 0.5;
      const s = rng() * 1.8 + 0.4;
      ctx.fillStyle = rgba('#ffffff', 0.3 + rng() * 0.7);
      ctx.fillRect(x, y, s, s);
    }
    drawMountainLayer(ctx, W, H, pal, rng, H * 0.62, 0.1, 0, 1, 0);
  },

  studio_glow(ctx, pal, rng, W, H) {
    const bg = ctx.createRadialGradient(W * 0.35, H * 0.4, 20, W * 0.35, H * 0.4, W * 0.7);
    bg.addColorStop(0, lerpHex(pal[2], pal[1], 0.3));
    bg.addColorStop(1, pal[0]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const lampX = W * 0.75;
    const lampY = H * 0.2;
    const glow = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, W * 0.45);
    glow.addColorStop(0, rgba(pal[pal.length - 1], 0.5));
    glow.addColorStop(1, rgba(pal[pal.length - 1], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const deskY = H * 0.65;
    const wood = ctx.createLinearGradient(0, deskY, 0, H);
    wood.addColorStop(0, lerpHex(pal[1], pal[0], 0.4));
    wood.addColorStop(1, pal[0]);
    ctx.fillStyle = wood;
    ctx.fillRect(0, deskY, W, H - deskY);

    const micX = W * 0.42;
    ctx.fillStyle = '#2a2a30';
    ctx.fillRect(micX - 4, deskY - H * 0.22, 8, H * 0.22);
    ctx.fillStyle = '#b0b4bc';
    ctx.beginPath();
    ctx.arc(micX, deskY - H * 0.23, 14, 0, Math.PI * 2);
    ctx.fill();
  },

  vinyl_table(ctx, pal, rng, W, H) {
    ctx.fillStyle = lerpHex(pal[0], pal[1], 0.35);
    ctx.fillRect(0, 0, W, H);
    const cx = W * 0.45;
    const cy = H * 0.48;
    const R = W * 0.28;
    const disc = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    disc.addColorStop(0, pal[pal.length - 1]);
    disc.addColorStop(0.35, '#1a1a1e');
    disc.addColorStop(0.36, '#252528');
    disc.addColorStop(0.5, '#121214');
    disc.addColorStop(1, '#0a0a0c');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#080808';
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.08, 0, Math.PI * 2);
    ctx.fill();
    const spec = ctx.createRadialGradient(W * 0.7, H * 0.25, 0, W * 0.7, H * 0.25, W * 0.5);
    spec.addColorStop(0, rgba('#ffffff', 0.12));
    spec.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = spec;
    ctx.fillRect(0, 0, W, H);
  }
};

const SCENE_NAMES = Object.keys(SCENES);

const GENRE_BIAS = {
  Pop: { mountain_lake: 2, ocean_sunset: 2, golden_field: 2 },
  Rock: { coastal_cliffs: 2.5, city_twilight: 2, snow_alps: 2 },
  'Hip-Hop': { rainy_street: 3, city_twilight: 2.5, studio_glow: 1.5 },
  Jazz: { rainy_street: 2, city_twilight: 2, studio_glow: 2.5, vinyl_table: 2 },
  Classical: { mountain_lake: 2.5, snow_alps: 2, forest_mist: 2 },
  Electronic: { aurora_night: 2.5, city_twilight: 2, starry_hills: 2 },
  'R&B': { city_twilight: 2, studio_glow: 2, ocean_sunset: 2 },
  Country: { golden_field: 3, desert_dunes: 2, autumn_river: 2.5 },
  Blues: { rainy_street: 2.5, city_twilight: 2 },
  Reggae: { coastal_cliffs: 3, ocean_sunset: 2.5 },
  Soul: { studio_glow: 2, vinyl_table: 2, city_twilight: 2 },
  Folk: { forest_mist: 3, autumn_river: 2.5, mountain_lake: 2 },
  Indie: { forest_mist: 2.5, autumn_river: 2.5, coastal_cliffs: 2 },
  Metal: { snow_alps: 2.5, starry_hills: 2, coastal_cliffs: 2 },
  Punk: { city_twilight: 2.5, rainy_street: 2.5 },
  Funk: { vinyl_table: 3, studio_glow: 2, city_twilight: 2 },
  Latin: { ocean_sunset: 2.5, coastal_cliffs: 2, desert_dunes: 2 },
  Disco: { city_twilight: 2.5, aurora_night: 2, vinyl_table: 2 },
  'Lo-Fi': { rainy_street: 2.5, forest_mist: 2, studio_glow: 2 },
  Trap: { rainy_street: 3, city_twilight: 2.5 },
  Synthwave: { aurora_night: 3, starry_hills: 2.5, city_twilight: 2 },
  Drill: { rainy_street: 3, city_twilight: 2.5 }
};

function pickPaintScene(rng, genreKey) {
  const bias = GENRE_BIAS[genreKey] || {};
  const weights = SCENE_NAMES.map((n) => bias[n] ?? 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = rng() * total;
  for (let i = 0; i < SCENE_NAMES.length; i++) {
    if (t < weights[i]) return SCENE_NAMES[i];
    t -= weights[i];
  }
  return SCENE_NAMES[0];
}

function renderPaintCover(sceneName, palette, rng, W, H) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  const fn = SCENES[sceneName] || SCENES.mountain_lake;
  fn(ctx, palette, rng, W, H);
  finishCover(ctx, W, H, palette, rng);
  return canvas;
}

module.exports = {
  SCENE_NAMES,
  pickPaintScene,
  renderPaintCover,
  finishCover,
  addSoftClouds,
  addForestMist,
  addRainStreaks,
  drawForestLayer,
  drawAurora,
  drawMountainLayer,
  drawWater,
  drawSky
};
