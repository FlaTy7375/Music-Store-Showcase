const { createCanvas } = require('canvas');
const { COVER_CACHE_VERSION } = require('../config/coverVersion');
const { makeRng } = require('../lib/rng');
const { getProfile } = require('../services/music/genres');
const { pickVariant } = require('./variants');
const { renderHybridCover } = require('./hybrid');
const { renderPaintCover, finishCover } = require('./paint');
const { drawPhotoScene } = require('./photoreal');
const { drawScene, SCENE_NAMES: LEGACY_SCENE_NAMES } = require('./scenes');
const { PHOTO_ALIAS } = require('./hybrid');

const CANONICAL_SIZE = 512;
const TEX_SIZE = 184;

function makeNoise(rng) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

  const grads = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dot = (h, x, y) => { const g = grads[h & 7]; return g[0] * x + g[1] * y; };

  return function noise2(x, y) {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = fade(xf);
    const v = fade(yf);
    const aa = perm[perm[xi] + yi];
    const ab = perm[perm[xi] + yi + 1];
    const ba = perm[perm[xi + 1] + yi];
    const bb = perm[perm[xi + 1] + yi + 1];
    const x1 = lerp(dot(aa, xf, yf), dot(ba, xf - 1, yf), u);
    const x2 = lerp(dot(ab, xf, yf - 1), dot(bb, xf - 1, yf - 1), u);
    return lerp(x1, x2, v); 
  };
}

function fbm(noise, x, y, octaves = 4) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function warp(noise, x, y, strength = 4) {
  const qx = fbm(noise, x, y, 3);
  const qy = fbm(noise, x + 5.2, y + 1.3, 3);
  return fbm(noise, x + strength * qx, y + strength * qy, 3);
}

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255];
}
function rotateHex(hex, deg, dl, ds) {
  const [r, g, b] = hexToRgb(hex);
  let [h, s, l] = rgbToHsl(r, g, b);
  h = (h + deg / 360 + 1) % 1;
  l = Math.max(0, Math.min(1, l + dl));
  s = Math.max(0, Math.min(1, s + ds));
  const [nr, ng, nb] = hslToRgb(h, s, l);
  return rgbToHex(nr, ng, nb);
}
function varyPalette(palette, rng) {
  const deg = (rng() - 0.5) * 140;
  const dl = (rng() - 0.5) * 0.18;
  const ds = (rng() - 0.5) * 0.28;
  let pal = palette.map((h, i) => rotateHex(h, deg + (rng() - 0.5) * 18 * i, dl + (rng() - 0.5) * 0.04, ds));
  if (rng() < 0.55) pal = pal.slice().reverse();
  if (rng() < 0.4) {
    const pivot = Math.floor(rng() * pal.length);
    pal = [...pal.slice(pivot), ...pal.slice(0, pivot)];
  }
  if (rng() < 0.25) {
    const accent = rotateHex(pal[pivotSafe(pal, rng)], 120 + rng() * 80, 0, 0.15);
    pal[Math.floor(rng() * pal.length)] = accent;
  }
  return pal;
}
function pivotSafe(pal, rng) {
  return Math.floor(rng() * pal.length);
}
function buildRamp(palette) {
  const stops = palette.map(hexToRgb);
  return function colorAt(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const seg = t * (stops.length - 1);
    const i = Math.floor(seg);
    const f = seg - i;
    const a = stops[i];
    const b = stops[Math.min(stops.length - 1, i + 1)];
    return [(a[0] + (b[0] - a[0]) * f) | 0, (a[1] + (b[1] - a[1]) * f) | 0, (a[2] + (b[2] - a[2]) * f) | 0];
  };
}
function hexToRgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function renderTexture(style, noise, ramp, rng, tex) {
  const off = createCanvas(tex, tex);
  const octx = off.getContext('2d');
  const img = octx.createImageData(tex, tex);
  const d = img.data;
  const scale = 2.0 + rng() * 2.5;
  const offX = rng() * 50;
  const offY = rng() * 50;
  const bandFreq = 3 + rng() * 6;
  const sunX = 0.3 + rng() * 0.4;
  const sunY = 0.25 + rng() * 0.25;

  for (let y = 0; y < tex; y++) {
    for (let x = 0; x < tex; x++) {
      const nx = (x / tex) * scale + offX;
      const ny = (y / tex) * scale + offY;
      let t;
      switch (style) {
        case 'nebula': { const w = warp(noise, nx, ny, 4.5); t = Math.pow((w + 1) / 2, 1.5); break; }
        case 'aurora': { const w = warp(noise, nx, ny, 2.5); const band = (Math.sin((y / tex) * Math.PI * bandFreq + w * 3) + 1) / 2; t = band * 0.7 + (w + 1) / 2 * 0.3; break; }
        case 'marble': { const f = fbm(noise, nx, ny, 4); t = Math.pow((Math.sin((nx + ny) * 1.5 + f * 6) + 1) / 2, 1.2); break; }
        case 'ridges': { const f = fbm(noise, nx, ny, 4); t = Math.pow(1 - Math.abs(f), 2.0); break; }
        case 'duotone': { const w = warp(noise, nx, ny, 3.5); t = Math.floor((w + 1) / 2 * 4) / 4 + 0.05; break; }
        case 'horizon': {
          const fy = y / tex; const sky = Math.pow(1 - fy, 1.4);
          const dx = x / tex - sunX, dy = fy - sunY;
          const sun = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 3.2);
          const haze = (fbm(noise, nx, ny * 0.4, 3) + 1) / 2 * 0.25;
          t = Math.min(1, sky * 0.7 + sun * 0.9 + haze); break;
        }
        case 'plasma': {
          const p = Math.sin(nx * 2.1 + fbm(noise, nx, ny, 2) * 4)
            + Math.sin(ny * 2.4 + fbm(noise, nx + 3, ny + 1, 2) * 3);
          t = (p + 2) / 4; break;
        }
        case 'clouds': {
          const c = fbm(noise, nx * 0.8, ny * 0.8, 5);
          t = Math.pow((c + 1) / 2, 0.75); break;
        }
        case 'lava': {
          const f = fbm(noise, nx, ny, 4);
          const vein = Math.pow(Math.max(0, Math.sin(f * 8 + nx * 2)), 3);
          t = 0.15 + vein * 0.75 + Math.max(0, f) * 0.2; break;
        }
        case 'cells': {
          const cx = Math.sin(nx * 1.7) * 2.3, cy = Math.cos(ny * 1.9) * 2.1;
          const c = fbm(noise, nx + cx, ny + cy, 3);
          t = Math.pow(Math.abs(Math.sin(c * 6)), 0.65); break;
        }
        case 'ripple': {
          const d = Math.hypot(x / tex - 0.5, y / tex - 0.5);
          const r = (Math.sin(d * 22 + fbm(noise, nx, ny, 2) * 2) + 1) / 2;
          t = r * 0.85 + (fbm(noise, nx, ny, 3) + 1) / 2 * 0.15; break;
        }
        case 'wood': {
          const ring = Math.sin(ny * 18 + fbm(noise, nx * 0.3, ny, 3) * 5);
          t = (ring + 1) / 2; break;
        }
        case 'fabric': {
          const weave = (Math.sin(nx * 14) * Math.sin(ny * 14) + 1) / 2;
          const f = (fbm(noise, nx, ny, 3) + 1) / 2;
          t = weave * 0.55 + f * 0.45; break;
        }
        default: { const w = warp(noise, nx, ny, 4); t = (w + 1) / 2; }
      }
      const [r, g, b] = ramp(t);
      const idx = (y * tex + x) * 4;
      d[idx] = r; d[idx + 1] = g; d[idx + 2] = b; d[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

function bgGradient(ctx, pal, rng, W, H) {
  const a = rng() * Math.PI * 2;
  const g = ctx.createLinearGradient(
    W / 2 + Math.cos(a) * W / 2, H / 2 + Math.sin(a) * H / 2,
    W / 2 - Math.cos(a) * W / 2, H / 2 - Math.sin(a) * H / 2
  );
  g.addColorStop(0, pal[0]);
  g.addColorStop(1, pal[Math.min(pal.length - 1, 1 + Math.floor(rng() * (pal.length - 1)))]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawRings(ctx, pal, noise, rng, W, H) {
  bgGradient(ctx, pal, rng, W, H);
  const cx = W * (0.35 + rng() * 0.3);
  const cy = H * (0.3 + rng() * 0.3);
  const maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
  const count = 14 + Math.floor(rng() * 16);
  const colors = pal.slice(1);
  for (let i = count; i >= 1; i--) {
    const r = (maxR / count) * i * (0.96 + fbm(noise, i * 0.3, 0, 2) * 0.06);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(colors[i % colors.length], 0.9);
    ctx.fill();
  }
}

function drawSunburst(ctx, pal, rng, W, H) {
  bgGradient(ctx, pal, rng, W, H);
  const cx = W * (0.3 + rng() * 0.4);
  const cy = H * (0.3 + rng() * 0.4);
  const rays = 16 + Math.floor(rng() * 24) * 2;
  const R = Math.hypot(W, H);
  const c1 = pal[pal.length - 1];
  const c2 = pal[pal.length - 2] || pal[1];
  const startA = rng() * Math.PI;
  for (let i = 0; i < rays; i++) {
    const a0 = startA + (i / rays) * Math.PI * 2;
    const a1 = startA + ((i + 1) / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
    ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(i % 2 ? c1 : c2, 0.55);
    ctx.fill();
  }
  const sunR = W * (0.08 + rng() * 0.12);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sunR);
  g.addColorStop(0, hexToRgba(pal[pal.length - 1], 1));
  g.addColorStop(1, hexToRgba(pal[pal.length - 1], 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - sunR, cy - sunR, sunR * 2, sunR * 2);
}

function drawMosaic(ctx, ramp, noise, rng, W, H) {
  const n = 8 + Math.floor(rng() * 9);
  const cw = W / n, ch = H / n;
  const scale = 1.5 + rng() * 2;
  const ox = rng() * 10, oy = rng() * 10;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = (warp(noise, c / n * scale + ox, r / n * scale + oy, 2.5) + 1) / 2;
      const [cr, cg, cb] = ramp(v);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(c * cw, r * ch, cw + 1, ch + 1);
    }
  }
}

function drawLowPoly(ctx, ramp, noise, rng, W, H) {
  const cols = 6 + Math.floor(rng() * 5);
  const rows = 6 + Math.floor(rng() * 5);
  const cw = W / cols, ch = H / rows;
  const pts = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const jx = (c > 0 && c < cols) ? (rng() - 0.5) * cw * 0.7 : 0;
      const jy = (r > 0 && r < rows) ? (rng() - 0.5) * ch * 0.7 : 0;
      row.push({ x: c * cw + jx, y: r * ch + jy });
    }
    pts.push(row);
  }
  const scale = 2 + rng() * 2;
  const tri = (a, b, c2, shade) => {
    const cx = (a.x + b.x + c2.x) / 3, cy = (a.y + b.y + c2.y) / 3;
    const v = (warp(noise, cx / W * scale, cy / H * scale, 2) + 1) / 2;
    const [cr, cg, cb] = ramp(Math.max(0, Math.min(1, v + shade)));
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y);
    ctx.closePath(); ctx.fill();
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tri(pts[r][c], pts[r][c + 1], pts[r + 1][c + 1], 0.05);
      tri(pts[r][c], pts[r + 1][c], pts[r + 1][c + 1], -0.05);
    }
  }
}

function drawMountains(ctx, pal, noise, rng, W, H) {
  
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal[0]);
  sky.addColorStop(1, pal[Math.min(pal.length - 1, 2)]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  
  const sunX = W * (0.2 + rng() * 0.6);
  const sunY = H * (0.18 + rng() * 0.22);
  const sunR = W * (0.07 + rng() * 0.09);
  const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.2);
  sg.addColorStop(0, hexToRgba(pal[pal.length - 1], 1));
  sg.addColorStop(0.5, hexToRgba(pal[pal.length - 1], 0.8));
  sg.addColorStop(1, hexToRgba(pal[pal.length - 1], 0));
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 2.2, 0, Math.PI * 2); ctx.fill();
  
  const layers = 3 + Math.floor(rng() * 3);
  for (let l = 0; l < layers; l++) {
    const baseY = H * (0.45 + (l / layers) * 0.5);
    const amp = H * (0.12 - l * 0.015) * (0.6 + rng() * 0.8);
    const freq = 1.5 + rng() * 3 + l;
    const phase = rng() * 10;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) {
      const y = baseY + fbm(noise, x / W * freq + phase, l * 2, 3) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath();
    const shade = 0.85 - l * (0.6 / layers);
    const [r, g, b] = hexToRgb(pal[Math.min(pal.length - 1, 1 + l)]);
    ctx.fillStyle = `rgb(${(r * shade) | 0},${(g * shade) | 0},${(b * shade) | 0})`;
    ctx.fill();
  }
}

function drawBlobs(ctx, pal, rng, W, H) {
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, W, H);
  const count = 5 + Math.floor(rng() * 5);
  for (let i = 0; i < count; i++) {
    const x = rng() * W, y = rng() * H;
    const rad = W * (0.12 + rng() * 0.32);
    const color = pal[1 + Math.floor(rng() * (pal.length - 1))];
    if (rng() < 0.35) {
      ctx.strokeStyle = hexToRgba(color, 0.85);
      ctx.lineWidth = W * (0.01 + rng() * 0.03);
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = hexToRgba(color, 0.6 + rng() * 0.35);
      ctx.beginPath();
      ctx.ellipse(x, y, rad, rad * (0.6 + rng() * 0.6), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function fillSky(ctx, pal, W, H, topIdx, botIdx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[topIdx]);
  g.addColorStop(1, pal[Math.min(pal.length - 1, botIdx)]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
function glowDisc(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.7);
  g.addColorStop(0, hexToRgba(color, 1));
  g.addColorStop(0.5, hexToRgba(color, 0.85));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill();
}
function darken(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`;
}

function drawForest(ctx, pal, noise, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 3);
  glowDisc(ctx, W * (0.2 + rng() * 0.6), H * (0.2 + rng() * 0.18), W * 0.08, pal[pal.length - 1]);
  
  const hy = H * 0.62;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, hy + fbm(noise, x / W * 3 + 7, 0, 3) * H * 0.08);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = darken(pal[2], 0.8); ctx.fill();
  
  const groundY = H * 0.72;
  ctx.fillStyle = darken(pal[1], 0.5); ctx.fillRect(0, groundY, W, H - groundY);
  
  const n = 7 + Math.floor(rng() * 8);
  const trees = [];
  for (let i = 0; i < n; i++) trees.push({ x: rng() * W, s: 0.12 + rng() * 0.26 });
  trees.sort((a, b) => a.s - b.s);
  for (const tr of trees) {
    const th = H * tr.s, tw = th * 0.55, bx = tr.x, by = groundY + H * 0.04 * rng();
    ctx.fillStyle = darken(pal[1], 0.28 + tr.s * 0.6);
    ctx.fillRect(bx - tw * 0.06, by - th * 0.18, tw * 0.12, th * 0.2);
    for (let k = 0; k < 3; k++) {
      const ty = by - th * (0.15 + k * 0.28), tcw = tw * (1 - k * 0.22), tch = th * 0.42;
      ctx.beginPath(); ctx.moveTo(bx, ty - tch); ctx.lineTo(bx - tcw / 2, ty); ctx.lineTo(bx + tcw / 2, ty); ctx.closePath(); ctx.fill();
    }
  }
}

function drawNight(ctx, pal, noise, rng, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, darken(pal[0], 0.7));
  g.addColorStop(1, pal[Math.min(pal.length - 1, 2)]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  
  const stars = 70 + Math.floor(rng() * 80);
  for (let i = 0; i < stars; i++) {
    const sx = rng() * W, sy = rng() * H * 0.78, sr = rng() * 1.6 + 0.4;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rng() * 0.6})`;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  
  const mx = W * (0.55 + rng() * 0.3), my = H * (0.2 + rng() * 0.18), mr = W * (0.08 + rng() * 0.05);
  glowDisc(ctx, mx, my, mr, pal[pal.length - 1]);
  ctx.fillStyle = pal[pal.length - 1];
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  if (rng() < 0.7) {
    ctx.fillStyle = darken(pal[0], 0.7);
    ctx.beginPath(); ctx.arc(mx + mr * 0.5, my - mr * 0.3, mr, 0, Math.PI * 2); ctx.fill();
  }
  
  const hy = H * 0.78;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, hy + fbm(noise, x / W * 2.5 + 3, 0, 3) * H * 0.1);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = darken(pal[0], 0.25); ctx.fill();
}

function drawSkyline(ctx, pal, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 3);
  glowDisc(ctx, W * (0.2 + rng() * 0.6), H * (0.22 + rng() * 0.18), W * 0.07, pal[pal.length - 1]);
  const baseY = H * (0.62 + rng() * 0.08);
  
  for (let layer = 0; layer < 2; layer++) {
    let x = -10;
    const shade = layer === 0 ? 0.45 : 0.25;
    const top = baseY + layer * H * 0.06;
    while (x < W) {
      const bw = W * (0.06 + rng() * 0.1);
      const bh = (H - top) * (0.35 + rng() * 0.65);
      const by = H - bh;
      ctx.fillStyle = darken(pal[1], shade);
      ctx.fillRect(x, Math.max(top, by), bw, H - Math.max(top, by));
      
      if (layer === 1) {
        const cols = Math.max(1, Math.floor(bw / (W * 0.022)));
        const rows = Math.max(1, Math.floor((H - by) / (H * 0.04)));
        for (let cc = 0; cc < cols; cc++) for (let rr = 0; rr < rows; rr++) {
          if (rng() < 0.5) {
            ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.55 + rng() * 0.35);
            ctx.fillRect(x + bw * (0.16 + cc * 0.8 / cols), by + (H - by) * (0.1 + rr * 0.85 / rows), bw * 0.32 / cols, (H - by) * 0.4 / rows);
          }
        }
      }
      x += bw + W * 0.012;
    }
  }
}

function drawPortrait(ctx, pal, rng, W, H) {
  
  const split = rng() < 0.5;
  if (split) {
    ctx.fillStyle = pal[1]; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = pal[2]; ctx.fillRect(0, H * 0.5, W, H * 0.5);
  } else {
    fillSky(ctx, pal, W, H, 1, 2);
  }
  const cx = W * (0.5 + (rng() - 0.5) * 0.12);
  
  glowDisc(ctx, cx, H * 0.4, W * 0.22, pal[pal.length - 1]);
  ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.5);
  ctx.beginPath(); ctx.arc(cx, H * 0.4, W * 0.2, 0, Math.PI * 2); ctx.fill();
  
  const body = rng() < 0.5 ? darken(pal[0], 0.55) : pal[pal.length - 2];
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(cx, H * 1.12, W * 0.36, H * 0.36, 0, 0, Math.PI * 2); ctx.fill(); 
  ctx.beginPath(); ctx.arc(cx, H * 0.45, W * 0.15, 0, Math.PI * 2); ctx.fill();                
  ctx.fillRect(cx - W * 0.07, H * 0.5, W * 0.14, H * 0.2);                                      
}

function drawPixelChar(ctx, pal, rng, W, H) {
  
  fillSky(ctx, pal, W, H, 0, 2);
  glowDisc(ctx, W / 2, H * 0.46, W * 0.3, pal[pal.length - 1]);

  const hw = 3 + Math.floor(rng() * 3);     
  const cols = hw * 2 + 1;
  const rows = cols + Math.floor(rng() * 3) - 1;
  const cell = Math.floor(Math.min(W, H) * 0.62 / Math.max(cols, rows));
  const spriteW = cols * cell, spriteH = rows * cell;
  const ox = Math.round((W - spriteW) / 2);
  const oy = Math.round((H - spriteH) / 2);

  const body = pal[pal.length - 1];
  const accent = pal[pal.length - 2] || pal[1];
  const outline = darken(body, 0.4);

  
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = new Array(cols).fill(false);
    for (let c = 0; c <= hw; c++) {
      const centerBias = 1 - Math.abs(c - hw) / (hw + 1);
      const midRow = 1 - Math.abs(r - rows / 2) / rows;
      const on = rng() < 0.35 + centerBias * 0.35 + midRow * 0.2;
      row[c] = on; row[cols - 1 - c] = on;
    }
    grid.push(row);
  }
  
  ctx.lineWidth = Math.max(1, cell * 0.08);
  ctx.strokeStyle = outline;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!grid[r][c]) continue;
      ctx.fillStyle = r > rows * 0.62 ? accent : body;
      ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
      ctx.strokeRect(ox + c * cell + 0.5, oy + r * cell + 0.5, cell - 1, cell - 1);
    }
  }
  
  const eyeRow = 1 + Math.floor(rng() * Math.max(1, rows * 0.35));
  for (const c of [hw - 1, hw + 1]) {
    if (c < 0 || c >= cols) continue;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + c * cell, oy + eyeRow * cell, cell, cell);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(ox + c * cell + cell * 0.3, oy + eyeRow * cell + cell * 0.3, cell * 0.4, cell * 0.4);
  }
}

function drawWaves(ctx, pal, noise, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 2);
  const layers = 4 + Math.floor(rng() * 4);
  for (let l = 0; l < layers; l++) {
    const base = H * (0.42 + l * 0.12);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 5) {
      const y = base + Math.sin(x / W * Math.PI * (3 + l) + rng() * 2) * H * (0.04 + l * 0.012)
        + fbm(noise, x / W * 2 + l, l, 2) * H * 0.03;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = hexToRgba(pal[1 + (l % (pal.length - 1))], 0.55 + l * 0.08);
    ctx.fill();
  }
}

function drawDesert(ctx, pal, noise, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 1);
  glowDisc(ctx, W * (0.15 + rng() * 0.7), H * (0.18 + rng() * 0.15), W * 0.1, pal[pal.length - 1]);
  const dunes = 5 + Math.floor(rng() * 4);
  for (let d = 0; d < dunes; d++) {
    const y0 = H * (0.55 + d * 0.08);
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) {
      ctx.lineTo(x, y0 + fbm(noise, x / W * (1.5 + d) + d * 3, d, 3) * H * (0.08 + d * 0.015));
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = darken(pal[1 + (d % (pal.length - 2))], 0.55 + d * 0.08);
    ctx.fill();
  }
}

function drawSynthGrid(ctx, pal, rng, W, H) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal[0]); sky.addColorStop(0.55, pal[1]); sky.addColorStop(1, pal[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sunY = H * (0.42 + rng() * 0.12);
  const sg = ctx.createLinearGradient(0, sunY - H * 0.2, 0, sunY + H * 0.05);
  sg.addColorStop(0, pal[pal.length - 1]); sg.addColorStop(1, hexToRgba(pal[pal.length - 2] || pal[1], 0));
  ctx.fillStyle = sg; ctx.fillRect(0, sunY - H * 0.25, W, H * 0.3);
  const horizon = H * (0.58 + rng() * 0.06);
  const cols = 10 + Math.floor(rng() * 8);
  ctx.strokeStyle = hexToRgba(pal[3] || pal[2], 0.85);
  ctx.lineWidth = Math.max(1, W * 0.004);
  for (let i = 0; i <= cols; i++) {
    const t = i / cols;
    ctx.beginPath();
    ctx.moveTo(W * t, horizon);
    ctx.lineTo(W * (0.5 + (t - 0.5) * 1.8), H);
    ctx.stroke();
  }
  const rows = 8 + Math.floor(rng() * 6);
  for (let j = 0; j <= rows; j++) {
    const y = horizon + (H - horizon) * (j / rows) * (j / rows);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawVinyl(ctx, pal, rng, W, H) {
  bgGradient(ctx, pal, rng, W, H);
  const cx = W * (0.45 + rng() * 0.1), cy = H * (0.42 + rng() * 0.12);
  const R = W * (0.32 + rng() * 0.08);
  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  for (let g = 0; g < 18; g++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.03 + g * 0.002})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, R * (0.35 + g * 0.035), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = pal[pal.length - 1];
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = darken(pal[0], 0.3);
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.08, 0, Math.PI * 2); ctx.fill();
}

function drawGeometric(ctx, pal, rng, W, H) {
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  const n = 12 + Math.floor(rng() * 18);
  for (let i = 0; i < n; i++) {
    const x1 = rng() * W, y1 = rng() * H, x2 = rng() * W, y2 = rng() * H, x3 = rng() * W, y3 = rng() * H;
    ctx.fillStyle = hexToRgba(pal[1 + Math.floor(rng() * (pal.length - 1))], 0.45 + rng() * 0.45);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
  }
}

function drawStripes(ctx, pal, rng, W, H) {
  const angle = rng() * Math.PI;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(angle);
  const count = 8 + Math.floor(rng() * 14);
  const stripeW = (Math.hypot(W, H) * 2) / count;
  for (let i = -count; i <= count; i++) {
    ctx.fillStyle = pal[Math.abs(i) % pal.length];
    ctx.fillRect(-W, i * stripeW - stripeW / 2, W * 2, stripeW + 1);
  }
  ctx.restore();
}

function drawCollage(ctx, pal, rng, W, H) {
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  const pieces = 6 + Math.floor(rng() * 8);
  for (let i = 0; i < pieces; i++) {
    const pw = W * (0.18 + rng() * 0.35), ph = H * (0.18 + rng() * 0.35);
    const px = rng() * W - pw * 0.3, py = rng() * H - ph * 0.3;
    ctx.save();
    ctx.translate(px + pw / 2, py + ph / 2);
    ctx.rotate((rng() - 0.5) * 0.8);
    ctx.fillStyle = hexToRgba(pal[1 + Math.floor(rng() * (pal.length - 1))], 0.75 + rng() * 0.2);
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.restore();
  }
}

function drawSplatter(ctx, pal, rng, W, H) {
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  const drops = 20 + Math.floor(rng() * 35);
  for (let i = 0; i < drops; i++) {
    const x = rng() * W, y = rng() * H;
    const rx = W * (0.02 + rng() * 0.12), ry = rx * (0.4 + rng() * 1.2);
    ctx.fillStyle = hexToRgba(pal[1 + Math.floor(rng() * (pal.length - 1))], 0.5 + rng() * 0.45);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAstro(ctx, pal, rng, W, H) {
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  const stars = 40 + Math.floor(rng() * 60);
  for (let i = 0; i < stars; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + rng() * 0.7})`;
    ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 2, 1 + rng() * 2);
  }
  const px = W * (0.25 + rng() * 0.5), py = H * (0.3 + rng() * 0.35);
  const pr = W * (0.1 + rng() * 0.14);
  glowDisc(ctx, px, py, pr, pal[pal.length - 1]);
  ctx.fillStyle = pal[2];
  ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  if (rng() < 0.7) {
    ctx.strokeStyle = hexToRgba(pal[pal.length - 1], 0.7);
    ctx.lineWidth = W * 0.018;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.8, pr * 0.35, rng() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLightning(ctx, pal, noise, rng, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, darken(pal[0], 0.5)); g.addColorStop(1, pal[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const bx = W * (0.3 + rng() * 0.4);
  let x = bx, y = H * 0.05;
  ctx.strokeStyle = pal[pal.length - 1];
  ctx.lineWidth = W * (0.008 + rng() * 0.012);
  ctx.shadowColor = hexToRgba(pal[pal.length - 1], 0.9);
  ctx.shadowBlur = W * 0.04;
  ctx.beginPath(); ctx.moveTo(x, y);
  while (y < H * 0.75) {
    x += (rng() - 0.5) * W * 0.12;
    y += H * (0.04 + rng() * 0.07);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  const hy = H * 0.72;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) ctx.lineTo(sx, hy + fbm(noise, sx / W * 3, 0, 2) * H * 0.08);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = darken(pal[0], 0.35); ctx.fill();
}

function drawConcert(ctx, pal, rng, W, H) {
  ctx.fillStyle = darken(pal[0], 0.4); ctx.fillRect(0, 0, W, H);
  const beams = 4 + Math.floor(rng() * 5);
  for (let b = 0; b < beams; b++) {
    const sx = W * rng();
    const g = ctx.createLinearGradient(sx, 0, sx + (rng() - 0.5) * W * 0.4, H * 0.65);
    g.addColorStop(0, hexToRgba(pal[1 + (b % (pal.length - 1))], 0.7));
    g.addColorStop(1, hexToRgba(pal[1 + (b % (pal.length - 1))], 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx - W * 0.08, 0); ctx.lineTo(sx + W * 0.08, 0);
    ctx.lineTo(sx + W * 0.25, H * 0.65); ctx.lineTo(sx - W * 0.25, H * 0.65);
    ctx.closePath(); ctx.fill();
  }
  const heads = 12 + Math.floor(rng() * 16);
  for (let i = 0; i < heads; i++) {
    const hx = rng() * W, hy = H * (0.72 + rng() * 0.08);
    ctx.fillStyle = darken(pal[0], 0.15 + rng() * 0.2);
    ctx.beginPath(); ctx.arc(hx, hy, W * (0.035 + rng() * 0.025), 0, Math.PI * 2); ctx.fill();
  }
}

function drawCascade(ctx, pal, noise, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 2);
  const cliffX = W * (0.35 + rng() * 0.3);
  ctx.fillStyle = darken(pal[1], 0.55);
  ctx.fillRect(cliffX - W * 0.08, 0, W * 0.16, H);
  const mist = ctx.createLinearGradient(cliffX - W * 0.15, H * 0.45, cliffX + W * 0.15, H);
  mist.addColorStop(0, hexToRgba(pal[2], 0.2));
  mist.addColorStop(1, hexToRgba(pal[3] || pal[2], 0.85));
  ctx.fillStyle = mist;
  ctx.fillRect(cliffX - W * 0.2, H * 0.35, W * 0.4, H * 0.65);
  ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.55);
  for (let s = 0; s < 5; s++) {
    const sx = cliffX + (rng() - 0.5) * W * 0.04;
    ctx.fillRect(sx, H * 0.2, W * 0.012, H * 0.55);
  }
  const poolY = H * 0.88;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, poolY + fbm(noise, x / W * 4, 1, 2) * H * 0.04);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = darken(pal[2], 0.7); ctx.fill();
}

function drawBand(ctx, pal, rng, W, H) {
  fillSky(ctx, pal, W, H, 1, 3);
  const count = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < count; i++) {
    const cx = W * (0.25 + i * (0.5 / Math.max(1, count - 1)) + (rng() - 0.5) * 0.08);
    const scale = 0.75 + rng() * 0.35;
    ctx.fillStyle = darken(pal[0], 0.35 + rng() * 0.25);
    ctx.beginPath();
    ctx.ellipse(cx, H * 1.05, W * 0.14 * scale, H * 0.22 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, H * (0.42 + rng() * 0.06), W * 0.08 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlowers(ctx, pal, rng, W, H) {
  bgGradient(ctx, pal, rng, W, H);
  const n = 5 + Math.floor(rng() * 8);
  for (let i = 0; i < n; i++) {
    const fx = rng() * W, fy = rng() * H;
    const petals = 5 + Math.floor(rng() * 4);
    const pr = W * (0.04 + rng() * 0.06);
    const col = pal[1 + Math.floor(rng() * (pal.length - 1))];
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2;
      ctx.fillStyle = hexToRgba(col, 0.65 + rng() * 0.3);
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * pr, fy + Math.sin(a) * pr, pr * 0.55, pr * 0.35, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pal[pal.length - 1];
    ctx.beginPath(); ctx.arc(fx, fy, pr * 0.35, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHalftone(ctx, pal, ramp, noise, rng, W, H) {
  bgGradient(ctx, pal, rng, W, H);
  const cell = 5 + Math.floor(rng() * 4);
  const scale = 1.5 + rng() * 2;
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      const v = (warp(noise, x / W * scale, y / H * scale, 2) + 1) / 2;
      const r = cell * 0.5 * v;
      const [cr, cg, cb] = ramp(v);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWireframe(ctx, pal, ramp, noise, rng, W, H) {
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, W, H);
  const cols = 10 + Math.floor(rng() * 6), rows = 10 + Math.floor(rng() * 6);
  const pts = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const x = (c / cols) * W, y = (r / rows) * H * 0.85 + H * 0.05;
      const z = fbm(noise, c * 0.4, r * 0.4, 3) * H * 0.18;
      row.push({ x, y: y - z, v: (z / H + 0.5) });
    }
    pts.push(row);
  }
  ctx.lineWidth = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = (pts[r][c].v + pts[r][c + 1].v + pts[r + 1][c].v) / 3;
      const [cr, cg, cb] = ramp(v);
      ctx.strokeStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath();
      ctx.moveTo(pts[r][c].x, pts[r][c].y);
      ctx.lineTo(pts[r][c + 1].x, pts[r][c + 1].y);
      ctx.lineTo(pts[r + 1][c].x, pts[r + 1][c].y);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pts[r][c + 1].x, pts[r][c + 1].y);
      ctx.lineTo(pts[r + 1][c + 1].x, pts[r + 1][c + 1].y);
      ctx.lineTo(pts[r + 1][c].x, pts[r + 1][c].y);
      ctx.closePath(); ctx.stroke();
    }
  }
}

function drawBeach(ctx, pal, rng, W, H) {
  fillSky(ctx, pal, W, H, 0, 1);
  glowDisc(ctx, W * (0.6 + rng() * 0.25), H * (0.2 + rng() * 0.12), W * 0.09, pal[pal.length - 1]);
  ctx.fillStyle = pal[2];
  ctx.fillRect(0, H * 0.58, W, H * 0.12);
  ctx.fillStyle = pal[3] || pal[1];
  ctx.fillRect(0, H * 0.7, W, H * 0.3);
  const palms = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < palms; i++) {
    const px = W * (0.1 + rng() * 0.8);
    ctx.strokeStyle = darken(pal[1], 0.45);
    ctx.lineWidth = W * 0.012;
    ctx.beginPath(); ctx.moveTo(px, H * 0.72); ctx.lineTo(px, H * (0.35 + rng() * 0.15)); ctx.stroke();
  }
}

function drawGraffiti(ctx, pal, rng, W, H) {
  ctx.fillStyle = darken(pal[0], 0.35); ctx.fillRect(0, 0, W, H);
  const strokes = 4 + Math.floor(rng() * 5);
  for (let s = 0; s < strokes; s++) {
    ctx.strokeStyle = pal[1 + Math.floor(rng() * (pal.length - 1))];
    ctx.lineWidth = W * (0.02 + rng() * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    let x = rng() * W, y = rng() * H;
    ctx.moveTo(x, y);
    const segs = 3 + Math.floor(rng() * 5);
    for (let i = 0; i < segs; i++) {
      x += (rng() - 0.5) * W * 0.35;
      y += (rng() - 0.5) * H * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (rng() < 0.6) {
    ctx.fillStyle = hexToRgba(pal[pal.length - 1], 0.35);
    ctx.fillRect(W * 0.08, H * 0.12, W * 0.35, H * 0.22);
  }
}

function addLightLeak(ctx, palette, rng, W, H) {
  const lx = rng() * W, ly = rng() * H * 0.6;
  const r = W * (0.4 + rng() * 0.4);
  const color = palette[1 + Math.floor(rng() * (palette.length - 1))];
  const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
  grad.addColorStop(0, hexToRgba(color, 0.4));
  grad.addColorStop(1, hexToRgba(color, 0));
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}

function addGrain(ctx, rng, amount, W, H) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function addVignette(ctx, W, H, strength = 0.5) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.75);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function addScanlines(ctx, rng, W, H) {
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  const gap = 3 + Math.floor(rng() * 3);
  for (let y = 0; y < H; y += gap) ctx.fillRect(0, y, W, 1);
}

function addHalftoneOverlay(ctx, pal, rng, W, H) {
  const cell = 8 + Math.floor(rng() * 6);
  const col = hexToRgba(pal[Math.floor(rng() * pal.length)], 0.12 + rng() * 0.15);
  ctx.fillStyle = col;
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      if (rng() < 0.55) continue;
      ctx.beginPath();
      ctx.arc(x + cell / 2, y + cell / 2, cell * (0.15 + rng() * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function addColorWash(ctx, pal, rng, W, H) {
  const c = pal[1 + Math.floor(rng() * (pal.length - 1))];
  ctx.globalCompositeOperation = rng() < 0.5 ? 'overlay' : 'soft-light';
  ctx.fillStyle = hexToRgba(c, 0.25 + rng() * 0.2);
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}

function applyMirror(ctx, canvas, rng, W, H) {
  if (rng() < 0.5) return canvas;
  const out = createCanvas(W, H);
  const octx = out.getContext('2d');
  octx.translate(W, 0);
  octx.scale(-1, 1);
  octx.drawImage(canvas, 0, 0);
  return out;
}

function applyTint(ctx, pal, rng, W, H) {
  const c = pal[Math.floor(rng() * pal.length)];
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = hexToRgba(c, 0.18 + rng() * 0.22);
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}

const FONT_STACK = '"Segoe UI", "DejaVu Sans", Arial, sans-serif';

function wrapLines(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function drawCoverLabels(ctx, title, artist, palette, W, H) {
  if (!title && !artist) return;

  const pad = W * 0.06;
  const maxW = W - pad * 2;
  const scrimH = H * 0.4;
  const scrim = ctx.createLinearGradient(0, 0, 0, scrimH);
  scrim.addColorStop(0, 'rgba(0,0,0,0.88)');
  scrim.addColorStop(0.6, 'rgba(0,0,0,0.55)');
  scrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, scrimH);

  const accent = palette[palette.length - 1] || '#ffffff';
  let titleSize = Math.max(12, W * 0.058);
  let artistSize = Math.max(9, W * 0.034);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  if (artist) {
    ctx.font = `600 ${artistSize}px ${FONT_STACK}`;
    while (ctx.measureText(artist).width > maxW && artistSize > 8) {
      artistSize -= 1;
      ctx.font = `600 ${artistSize}px ${FONT_STACK}`;
    }
  }

  if (title) {
    ctx.font = `800 ${titleSize}px ${FONT_STACK}`;
    let lines = wrapLines(ctx, title, maxW);
    while ((lines.some((ln) => ctx.measureText(ln).width > maxW) || lines.length > 3) && titleSize > 9) {
      titleSize -= 1;
      ctx.font = `800 ${titleSize}px ${FONT_STACK}`;
      lines = wrapLines(ctx, title, maxW);
    }
  }

  let y = pad;
  if (title) {
    ctx.font = `800 ${titleSize}px ${FONT_STACK}`;
    const lines = wrapLines(ctx, title, maxW);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = Math.max(2, W * 0.01);
      ctx.fillText(lines[i], pad, y);
      ctx.shadowBlur = 0;
      y += titleSize * 1.12;
    }
  }

  if (artist) {
    if (title) y += titleSize * 0.15;
    ctx.font = `600 ${artistSize}px ${FONT_STACK}`;
    ctx.fillStyle = hexToRgba(accent, 0.95);
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = Math.max(2, W * 0.008);
    ctx.fillText(artist, pad, y);
    ctx.shadowBlur = 0;
  }
}

const ORGANIC = [
  'nebula', 'aurora', 'marble', 'ridges', 'duotone', 'horizon',
  'plasma', 'clouds', 'lava', 'cells', 'ripple', 'wood', 'fabric'
];

const STYLE_GROUPS = [
  {
    name: 'abstract',
    weight: 1,
    styles: [
      'nebula', 'aurora', 'marble', 'ridges', 'plasma', 'clouds', 'cells', 'ripple',
      'rings', 'mosaic', 'lowpoly', 'halftone', 'wireframe'
    ]
  },
  {
    name: 'nature',
    weight: 5,
    styles: [
      'mountains', 'horizon', 'forest', 'night', 'waves', 'desert', 'cascade', 'beach',
      'flowers', 'lightning', 'lake', 'meadow', 'snowfield', 'barn', 'misty_pier',
      'cliff_coast', 'cherry_path', 'sailboat', 'vineyard', 'canyon', 'greenhouse',
      'tulip_field', 'rainbow_field', 'fog_forest', 'campfire', 'underwater', 'savanna',
      'lighthouse', 'bridge'
    ]
  },
  {
    name: 'music',
    weight: 5,
    styles: [
      'portrait', 'band', 'concert', 'studio', 'microphone', 'guitar', 'piano',
      'headphones', 'vinyl', 'dancer', 'orchestra', 'saxophone', 'dj_deck', 'pixel'
    ]
  },
  {
    name: 'urban',
    weight: 4,
    styles: ['skyline', 'street', 'neon_alley', 'subway', 'rooftop', 'highway', 'market', 'graffiti']
  },
  {
    name: 'interior',
    weight: 3,
    styles: ['rain_window', 'lofi_room', 'jazz_club', 'cafe', 'library']
  },
  {
    name: 'transport',
    weight: 2,
    styles: ['train', 'airplane', 'motorcycle', 'sailboat']
  },
  { name: 'city', weight: 2, styles: ['skyline', 'synthgrid', 'neon_alley', 'rooftop'] },
  { name: 'retro', weight: 2, styles: ['vinyl', 'synthgrid', 'dj_deck'] },
  { name: 'cosmos', weight: 1.5, styles: ['astro', 'airplane', 'lighthouse'] },
  { name: 'sport', weight: 1.5, styles: ['boxing', 'dancer', 'concert'] }
];

const GENRE_STYLE_BIAS = {
  Pop: { abstract: 0.8, nature: 1.2, music: 2, urban: 1.2, interior: 1, transport: 0.8, city: 1, retro: 1, cosmos: 0.8, sport: 1.2 },
  Rock: { abstract: 0.9, nature: 1, music: 2.5, urban: 1.5, interior: 0.8, transport: 1, city: 1.2, retro: 1.2, cosmos: 0.6, sport: 1.5 },
  'Hip-Hop': { abstract: 0.7, nature: 0.6, music: 2, urban: 2.5, interior: 1.2, transport: 1, city: 2.5, retro: 1, cosmos: 0.5, sport: 1.2 },
  Jazz: { abstract: 0.6, nature: 0.8, music: 2.5, urban: 1.8, interior: 2.5, transport: 0.8, city: 1.8, retro: 1.5, cosmos: 0.5, sport: 1 },
  Classical: { abstract: 0.5, nature: 2, music: 2.5, urban: 0.8, interior: 2, transport: 0.8, city: 0.6, retro: 0.8, cosmos: 0.8, sport: 1.2 },
  Electronic: { abstract: 1.2, nature: 0.7, music: 2, urban: 2, interior: 1.5, transport: 1, city: 2, retro: 2, cosmos: 1.2, sport: 0.8 },
  'R&B': { abstract: 0.8, nature: 0.7, music: 2.5, urban: 1.5, interior: 2, transport: 0.8, city: 1.5, retro: 1.2, cosmos: 0.6, sport: 1 },
  Country: { abstract: 0.5, nature: 2.8, music: 1.5, urban: 0.5, interior: 1, transport: 1.2, city: 0.4, retro: 0.8, cosmos: 0.5, sport: 0.8 },
  Blues: { abstract: 0.7, nature: 1.2, music: 2.2, urban: 1.5, interior: 2, transport: 0.8, city: 1.2, retro: 1.2, cosmos: 0.5, sport: 0.8 },
  Reggae: { abstract: 0.7, nature: 2.2, music: 1.8, urban: 1, interior: 1, transport: 1, city: 0.8, retro: 0.8, cosmos: 0.6, sport: 1 },
  Soul: { abstract: 0.8, nature: 1, music: 2.8, urban: 1.2, interior: 1.8, transport: 0.8, city: 1, retro: 1.5, cosmos: 0.5, sport: 1.2 },
  Folk: { abstract: 0.4, nature: 2.8, music: 1.8, urban: 0.5, interior: 1.5, transport: 0.8, city: 0.4, retro: 0.6, cosmos: 0.5, sport: 0.6 },
  Indie: { abstract: 1, nature: 2, music: 2, urban: 1.5, interior: 1.8, transport: 1, city: 1.2, retro: 1, cosmos: 0.8, sport: 1 },
  Metal: { abstract: 1, nature: 1, music: 2.5, urban: 1.5, interior: 0.8, transport: 1, city: 1.5, retro: 1, cosmos: 1, sport: 1.8 },
  Punk: { abstract: 1.2, nature: 0.6, music: 2.2, urban: 2, interior: 0.8, transport: 1, city: 2, retro: 1.2, cosmos: 0.5, sport: 1.5 },
  Funk: { abstract: 1, nature: 0.8, music: 2.5, urban: 1.5, interior: 1.5, transport: 1, city: 1.5, retro: 1.8, cosmos: 0.5, sport: 1.5 },
  Latin: { abstract: 0.8, nature: 2, music: 2.2, urban: 1.5, interior: 1.5, transport: 1, city: 1.2, retro: 1, cosmos: 0.6, sport: 1.8 },
  Disco: { abstract: 1.2, nature: 0.6, music: 2.5, urban: 1.8, interior: 1.5, transport: 0.8, city: 1.8, retro: 2.5, cosmos: 0.8, sport: 1.5 },
  'Lo-Fi': { abstract: 0.9, nature: 1.8, music: 2, urban: 1.2, interior: 2.8, transport: 0.8, city: 1, retro: 1.2, cosmos: 0.6, sport: 0.6 },
  Trap: { abstract: 0.8, nature: 0.5, music: 2, urban: 2.5, interior: 1.2, transport: 1, city: 2.8, retro: 1, cosmos: 0.5, sport: 1.2 },
  Synthwave: { abstract: 1.2, nature: 0.8, music: 2, urban: 2.2, interior: 1.2, transport: 1.2, city: 2.5, retro: 2.8, cosmos: 1.5, sport: 0.6 },
  Drill: { abstract: 0.7, nature: 0.5, music: 1.8, urban: 2.8, interior: 1, transport: 1, city: 2.8, retro: 0.8, cosmos: 0.5, sport: 1.2 }
};

function styleWeight(bias, groupName, baseWeight) {
  const mult = bias[groupName] ?? 1;
  return baseWeight * Math.min(2.1, 0.65 + mult * 0.45);
}

function pickStyle(rng, genreKey) {
  const bias = GENRE_STYLE_BIAS[genreKey] || GENRE_STYLE_BIAS.Pop;
  const groups = STYLE_GROUPS.map((g) => ({
    ...g,
    weight: styleWeight(bias, g.name, g.weight)
  }));
  const total = groups.reduce((s, g) => s + g.weight, 0);
  let t = rng() * total;
  let grp = groups[0];
  for (const g of groups) {
    if (t < g.weight) { grp = g; break; }
    t -= g.weight;
  }
  return { style: grp.styles[Math.floor(rng() * grp.styles.length)], group: grp.name };
}

function drawStructuredStyle(ctx, style, palette, ramp, noise, rng, W, H) {
  if (LEGACY_SCENE_NAMES.includes(style)) {
    drawScene(ctx, style, palette, noise, fbm, rng, W, H);
    return;
  }
  switch (style) {
    case 'rings': drawRings(ctx, palette, noise, rng, W, H); break;
    case 'sunburst': drawSunburst(ctx, palette, rng, W, H); break;
    case 'mosaic': drawMosaic(ctx, ramp, noise, rng, W, H); break;
    case 'lowpoly': drawLowPoly(ctx, ramp, noise, rng, W, H); break;
    case 'mountains': drawMountains(ctx, palette, noise, rng, W, H); break;
    case 'blobs': drawBlobs(ctx, palette, rng, W, H); break;
    case 'forest': drawForest(ctx, palette, noise, rng, W, H); break;
    case 'night': drawNight(ctx, palette, noise, rng, W, H); break;
    case 'skyline': drawSkyline(ctx, palette, rng, W, H); break;
    case 'portrait':
    case 'pixel':
      drawGeometric(ctx, palette, rng, W, H);
      break;
    case 'waves': drawWaves(ctx, palette, noise, rng, W, H); break;
    case 'desert': drawDesert(ctx, palette, noise, rng, W, H); break;
    case 'synthgrid': drawSynthGrid(ctx, palette, rng, W, H); break;
    case 'vinyl': drawVinyl(ctx, palette, rng, W, H); break;
    case 'geometric': drawGeometric(ctx, palette, rng, W, H); break;
    case 'stripes': drawStripes(ctx, palette, rng, W, H); break;
    case 'collage': drawCollage(ctx, palette, rng, W, H); break;
    case 'splatter': drawSplatter(ctx, palette, rng, W, H); break;
    case 'astro': drawAstro(ctx, palette, rng, W, H); break;
    case 'lightning': drawLightning(ctx, palette, noise, rng, W, H); break;
    case 'concert': drawConcert(ctx, palette, rng, W, H); break;
    case 'cascade': drawCascade(ctx, palette, noise, rng, W, H); break;
    case 'band': drawBand(ctx, palette, rng, W, H); break;
    case 'flowers': drawFlowers(ctx, palette, rng, W, H); break;
    case 'halftone': drawHalftone(ctx, palette, ramp, noise, rng, W, H); break;
    case 'wireframe': drawWireframe(ctx, palette, ramp, noise, rng, W, H); break;
    case 'beach': drawBeach(ctx, palette, rng, W, H); break;
    case 'graffiti': drawGraffiti(ctx, palette, rng, W, H); break;
    default: drawMosaic(ctx, ramp, noise, rng, W, H);
  }
}

function renderCoverBackground(seed, genreKey) {
  const W = CANONICAL_SIZE, H = CANONICAL_SIZE;

  const variant = pickVariant(seed, genreKey);
  const rng = makeRng(`${seed}|${genreKey}|v${variant.id}`);
  const profile = getProfile(genreKey);
  const palette = varyPalette(profile.palette, makeRng(`${seed}|${genreKey}-pal`));
  const noise = makeNoise(rng);
  const ramp = buildRamp(palette);

  let canvas;

  switch (variant.renderer) {
    case 'hybrid':
      canvas = renderHybridCover(variant, palette, noise, fbm, rng, W, H);
      break;
    case 'paint':
      canvas = renderPaintCover(variant.scene, palette, rng, W, H);
      break;
    case 'photo': {
      canvas = createCanvas(W, H);
      const ctx = canvas.getContext('2d');
      const photoScene = PHOTO_ALIAS[variant.scene] || variant.scene;
      drawPhotoScene(ctx, photoScene, palette, noise, fbm, rng, W, H, { lightPost: true });
      finishCover(ctx, W, H, palette, rng);
      break;
    }
    case 'legacy': {
      canvas = createCanvas(W, H);
      const ctx = canvas.getContext('2d');
      if (LEGACY_SCENE_NAMES.includes(variant.scene)) {
        drawScene(ctx, variant.scene, palette, noise, fbm, rng, W, H);
      } else {
        drawStructuredStyle(ctx, variant.scene, palette, ramp, noise, rng, W, H);
      }
      finishCover(ctx, W, H, palette, rng);
      break;
    }
    case 'abstract':
    default: {
      canvas = createCanvas(W, H);
      const ctx = canvas.getContext('2d');
      drawStructuredStyle(ctx, variant.scene, palette, ramp, noise, rng, W, H);
      finishCover(ctx, W, H, palette, rng);
      break;
    }
  }

  return { canvas, palette };
}

const bgCache = new Map();
const cache = new Map();
const MAX_BG_CACHE = 500;
const MAX_CACHE = 800;

function touchCache(map, key, value, max) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > max) map.delete(map.keys().next().value);
}

function getBackground(seed, genreKey) {
  const key = `${COVER_CACHE_VERSION}|${seed}|${genreKey}`;
  if (bgCache.has(key)) {
    const entry = bgCache.get(key);
    touchCache(bgCache, key, entry, MAX_BG_CACHE);
    return entry;
  }
  const entry = renderCoverBackground(seed, genreKey);
  touchCache(bgCache, key, entry, MAX_BG_CACHE);
  return entry;
}

function generateCover(seed, genreKey = 'Pop', size = 600, title = '', artist = '') {
  const labelKey = title || artist ? `${title}|${artist}` : '';
  const key = `${COVER_CACHE_VERSION}|${seed}|${genreKey}|${labelKey}`;
  if (cache.has(key)) {
    const buf = cache.get(key);
    touchCache(cache, key, buf, MAX_CACHE);
    return buf;
  }

  const { canvas: bg, palette } = getBackground(seed, genreKey);
  const out = createCanvas(CANONICAL_SIZE, CANONICAL_SIZE);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bg, 0, 0);
  if (labelKey) drawCoverLabels(ctx, title, artist, palette, CANONICAL_SIZE, CANONICAL_SIZE);

  const buf = out.toBuffer('image/jpeg', { quality: 0.9, progressive: true });
  touchCache(cache, key, buf, MAX_CACHE);
  return buf;
}

function clearCoverCache() {
  bgCache.clear();
  cache.clear();
}

module.exports = { generateCover, clearCoverCache, COVER_CACHE_VERSION };
