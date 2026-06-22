const { createCanvas } = require('canvas');
const RENDER_SCALE = 2;

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function clamp(v, a = 0, b = 255) {
  return v < a ? a : v > b ? b : v | 0;
}
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1)));
  return t * t * (3 - 2 * t);
}
function palRgb(pal) {
  return pal.map(hexToRgb);
}
function rngFrom(a, b, c) {
  const v = Math.sin(a * 12.9898 + b * 78.233 + c * 45.164) * 43758.5453;
  return v - Math.floor(v);
}
function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function putPx(d, idx, rgb) {
  d[idx] = clamp(rgb[0]);
  d[idx + 1] = clamp(rgb[1]);
  d[idx + 2] = clamp(rgb[2]);
  d[idx + 3] = 255;
}

function buildHeightMap(W, H, fn) {
  const hm = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) hm[y * W + x] = fn(x / W, y / H);
  }
  return hm;
}

function hmAt(hm, W, H, x, y) {
  const xi = x < 0 ? 0 : x >= W ? W - 1 : x | 0;
  const yi = y < 0 ? 0 : y >= H ? H - 1 : y | 0;
  return hm[yi * W + xi];
}

function hmAtBilinear(hm, W, H, fx, fy) {
  const x = Math.max(0, Math.min(W - 1.001, fx));
  const y = Math.max(0, Math.min(H - 1.001, fy));
  const x0 = x | 0;
  const y0 = y | 0;
  const tx = x - x0;
  const ty = y - y0;
  const a = hmAt(hm, W, H, x0, y0);
  const b = hmAt(hm, W, H, x0 + 1, y0);
  const c = hmAt(hm, W, H, x0, y0 + 1);
  const e = hmAt(hm, W, H, x0 + 1, y0 + 1);
  return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + e * tx * ty;
}

function normalFromHm(hm, W, H, x, y, zScale = 2.2) {
  const hx = hmAtBilinear(hm, W, H, x + 1.2, y) - hmAtBilinear(hm, W, H, x - 1.2, y);
  const hy = hmAtBilinear(hm, W, H, x, y + 1.2) - hmAtBilinear(hm, W, H, x, y - 1.2);
  return norm3([-hx * zScale, -hy * zScale, 1]);
}

function ridgedFbm(noise, fbm, x, y, octaves, off = 0) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = (fbm(noise, x * freq + off, y * freq + off * 0.01, 1) + 1) * 0.5;
    n = 1 - Math.abs(n * 2 - 1);
    n *= prev;
    prev = Math.min(1, n * 1.02);
    sum += n * amp;
    amp *= 0.52;
    freq *= 2.08;
  }
  return sum;
}

function warpUV(noise, fbm, u, v, off, strength = 0.05) {
  const wx = fbm(noise, u * 2.5 + off, v * 2.5, 3) * strength;
  const wy = fbm(noise, u * 2.5 + off + 4.1, v * 2.5 + 1.7, 3) * strength;
  return [u + wx, v + wy * 0.6];
}

function enrichSurface(rgb, noise, fbm, u, v, off, amount = 0.14) {
  const d1 = fbm(noise, u * 48 + off, v * 48, 4);
  const d2 = fbm(noise, u * 112 + off, v * 112, 2);
  const d3 = fbm(noise, u * 220 + off, v * 220, 1) * 0.5;
  const variation = (d1 * 0.5 + d2 * 0.35 + d3 * 0.15) * amount;
  return [
    rgb[0] * (1 + variation),
    rgb[1] * (1 + variation * 0.96),
    rgb[2] * (1 + variation * 0.92)
  ];
}

function shadeLit(base, normal, sunDir, ambient, diffuse, specCol, specPow) {
  const ndl = Math.max(0, dot3(normal, sunDir));
  const half = norm3([sunDir[0], sunDir[1], sunDir[2] + 0.6]);
  const ndh = Math.max(0, dot3(normal, half));
  let c = lerp3(base, base, ambient);
  c = lerp3(c, lerp3(base, [255, 255, 255], 0.15), ndl * diffuse);
  if (specCol && ndh > 0) c = lerp3(c, specCol, Math.pow(ndh, specPow) * 0.35);
  return c;
}

function fogBlend(rgb, fogCol, dist, strength) {
  const f = 1 - Math.exp(-dist * strength);
  return lerp3(rgb, fogCol, Math.min(1, f));
}

function skyAt(u, v, horizon, sunX, sunY, cols, cloudNoise, cloud2) {
  const vNorm = Math.max(0, Math.min(1, v / horizon));
  const zenith = lerp3(cols[0], [18, 42, 105], 0.42);
  const mid = lerp3(cols[1], [70, 125, 185], 0.3);
  const haze = lerp3(cols[2], [215, 205, 190], 0.38);
  let c = lerp3(haze, mid, Math.pow(vNorm, 0.55));
  c = lerp3(c, zenith, Math.pow(1 - vNorm, 1.15));

  const dx = u - sunX;
  const dy = v - sunY;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.2) {
    const s = Math.pow(1 - d / 0.2, 1.5);
    c = lerp3(c, cols[cols.length - 1], s * 0.75);
  }
  if (d < 0.38) {
    const g = Math.pow(1 - d / 0.38, 2.6) * 0.35;
    c = lerp3(c, lerp3(cols[cols.length - 1], [255, 230, 180], 0.35), g);
  }

  const c1 = smoothstep(0.18, 0.55, cloudNoise);
  if (c1 > 0) {
    const cloudSh = lerp3([252, 253, 255], [255, 255, 255], cloud2 * 0.5);
    c = lerp3(c, cloudSh, c1 * 0.78);
  }
  const c2 = smoothstep(0.28, 0.62, cloud2);
  if (c2 > 0) c = lerp3(c, [255, 255, 255], c2 * 0.48);

  return c;
}

function waterShade(base, skyRef, u, v, waterY, sunX, ripple, depth) {
  const fresnel = 0.04 + 0.96 * Math.pow(1 - depth, 3);
  let rgb = lerp3(base, skyRef, fresnel * 0.55);
  rgb = lerp3(rgb, lerp3(base, [255, 255, 255], 0.2), ripple * 0.18);
  const spec = Math.max(0, 1 - Math.abs(u - sunX) * 9 - (v - waterY) * 14);
  rgb = lerp3(rgb, [255, 252, 240], spec * 0.22);
  return rgb;
}

function tonemap(v) {
  const x = Math.max(0, v / 255);
  const a = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14);
  return a * 255;
}

function applyBloom(d, W, H, threshold = 0.65, strength = 0.14) {
  const tmp = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = d[i] / 255;
      const g = d[i + 1] / 255;
      const b = d[i + 2] / 255;
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const t = Math.max(0, lum - threshold) / Math.max(0.001, 1 - threshold);
      const j = (y * W + x) * 3;
      tmp[j] = r * t;
      tmp[j + 1] = g * t;
      tmp[j + 2] = b * t;
    }
  }
  const blur = new Float32Array(tmp.length);
  const rad = 1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let n = 0;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = (yy * W + xx) * 3;
          sr += tmp[j];
          sg += tmp[j + 1];
          sb += tmp[j + 2];
          n++;
        }
      }
      const j = (y * W + x) * 3;
      blur[j] = sr / n;
      blur[j + 1] = sg / n;
      blur[j + 2] = sb / n;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const j = (y * W + x) * 3;
      d[i] = clamp(d[i] + blur[j] * 255 * strength);
      d[i + 1] = clamp(d[i + 1] + blur[j + 1] * 255 * strength);
      d[i + 2] = clamp(d[i + 2] + blur[j + 2] * 255 * strength);
    }
  }
}

function addGrain(d, W, H, noise, fbm, amt) {
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const n = fbm(noise, x * 0.05, y * 0.05, 2) * amt;
      d[i] = clamp(d[i] + n);
      d[i + 1] = clamp(d[i + 1] + n * 0.97);
      d[i + 2] = clamp(d[i + 2] + n * 0.94);
    }
  }
}

function postProcess(d, W, H, noise, fbm, contrast = 0.1) {
  if (!postProcess.light) applyBloom(d, W, H, 0.62, 0.12);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) {
        let v = d[i + c];
        v = v + contrast * (v - 127.5) * Math.abs(v - 127.5) / 127.5;
        d[i + c] = clamp(tonemap(v));
      }
    }
  }
  addGrain(d, W, H, noise, fbm, 3.2);
}

const SCENES = {
  mountain_lake(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 80;
    const horizon = 0.42 + rng() * 0.06;
    const waterY = horizon + 0.11 + rng() * 0.04;
    const sunX = 0.22 + rng() * 0.55;
    const sunY = 0.08 + rng() * 0.1;
    const sunDir = norm3([sunX - 0.5, sunY - 0.35, 0.55]);

    const hm = buildHeightMap(W, H, (u, v) => {
      if (v < horizon) return 0;
      const [wu] = warpUV(noise, fbm, u, v, off, 0.06);
      const r1 = horizon + ridgedFbm(noise, fbm, wu * 2.4, 0.32, 6, off) * 0.26
        + fbm(noise, wu * 5.5 + off, 1.1, 4) * 0.045;
      const r2 = horizon + ridgedFbm(noise, fbm, (wu + 0.4) * 1.5, 0.72, 5, off + 3) * 0.17;
      return Math.max(r1, r2 * 0.97);
    });

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        const cn = (fbm(noise, u * 2.2 + off, v * 1.8, 4) + 1) / 2;
        const cn2 = (fbm(noise, u * 4 + off, v * 3, 3) + 1) / 2;
        let rgb;

        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, cn, cn2);
        } else if (v < waterY) {
          const ridge = hmAt(hm, W, H, x, y);
          if (v >= ridge) {
            const n = normalFromHm(hm, W, H, x, y, 3.5);
            const slope = (v - ridge) / Math.max(0.001, waterY - ridge);
            const rockBase = lerp3(cols[1], cols[2], slope);
            const tex = (fbm(noise, u * 24, v * 20, 3) + 1) / 2;
            const moss = Math.max(0, fbm(noise, u * 8 + off, v * 6, 3));
            let base = lerp3(rockBase, cols[0], tex * 0.35 + moss * 0.12);
            rgb = shadeLit(base, n, sunDir, 0.22, 0.78, cols[cols.length - 1], 18);
            rgb = enrichSurface(rgb, noise, fbm, u, v, off, 0.16);
            rgb = fogBlend(rgb, cols[1], (v - horizon) * 2.2, 0.35);
          } else {
            const h = (ridge - v) / Math.max(0.001, ridge - horizon);
            rgb = lerp3(cols[2], cols[1], 1 - h);
            if (h > 0.55) rgb = lerp3(rgb, [248, 250, 255], (h - 0.55) * 2.5);
            const n = normalFromHm(hm, W, H, x, y, 2.5);
            rgb = shadeLit(rgb, n, sunDir, 0.35, 0.45, null, 0);
            rgb = enrichSurface(rgb, noise, fbm, u, v, off + 1, 0.1);
            rgb = fogBlend(rgb, cols[1], (ridge - v) * 3, 0.55);
          }
        } else {
          const depth = (v - waterY) / (1 - waterY);
          const ripple = Math.sin(u * 140 + fbm(noise, u * 9, v * 9 + off, 3) * 7) * 0.5 + 0.5;
          const base = lerp3(cols[2], lerp3(cols[1], cols[0], 0.4), depth * 0.55);
          const refV = waterY - (v - waterY) * 0.82;
          const skyRef = refV < horizon ? skyAt(u, refV, horizon, sunX, sunY, cols, cn * 0.7, cn2 * 0.5) : base;
          rgb = waterShade(base, skyRef, u, v, waterY, sunX, ripple, depth);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  city_twilight(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 50;
    const horizon = 0.36 + rng() * 0.08;
    const ground = 0.72 + rng() * 0.06;
    const sunX = 0.78 + rng() * 0.15;
    const sunY = 0.26 + rng() * 0.08;
    const sunDir = norm3([0.4, -0.2, 0.65]);
    const bands = 32;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        const cn = (fbm(noise, u * 1.5 + off, v, 3) + 1) / 2;
        const cn2 = (fbm(noise, u * 3 + off, v * 2, 2) + 1) / 2;

        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, cn * 0.55, cn2 * 0.4);
        } else if (v < ground) {
          const band = Math.floor(u * bands + off * 0.08) % bands;
          const bx = (u * bands + off * 0.08) % 1;
          const hSeed = fbm(noise, band * 0.65 + off, 2, 3);
          const bTop = ground - (0.16 + hSeed * 0.44);
          if (v >= bTop) {
            const faceShade = bx < 0.04 ? 0.82 : bx > 0.96 ? 0.72 : 0.48 + bx * 0.22;
            rgb = lerp3(cols[1], cols[0], faceShade);
            rgb = enrichSurface(rgb, noise, fbm, u, v, off + band, 0.08);
            const floorN = Math.floor((v - bTop) / ((ground - bTop) / 14));
            const winC = Math.floor(bx * 14);
            if (floorN > 0 && winC > 0 && winC < 13 && rngFrom(band, floorN, winC) > 0.38) {
              const warm = rngFrom(band, floorN, winC + 11) > 0.48;
              const glow = warm ? cols[cols.length - 1] : [170, 200, 240];
              rgb = lerp3(rgb, glow, 0.52 + rngFrom(band, floorN, winC + 3) * 0.2);
            }
            const ledge = Math.abs((v - bTop) % ((ground - bTop) / 14) - 1) < 0.08;
            if (ledge) rgb = lerp3(rgb, cols[2], 0.35);
          } else {
            rgb = lerp3(cols[2], cols[1], (v - horizon) / (bTop - horizon));
            rgb = fogBlend(rgb, cols[1], (bTop - v) * 2.5, 0.4);
          }
        } else {
          const wet = (Math.sin(u * 80) * 0.5 + 0.5) * 0.5 + fbm(noise, u * 12, v * 12, 2) * 0.5;
          rgb = lerp3(cols[0], cols[1], wet * 0.55);
          rgb = lerp3(rgb, cols[cols.length - 1], Math.max(0, 0.3 - Math.abs(u - 0.5)) * 0.12);
          const refl = skyAt(u, horizon * 0.85, horizon, sunX, sunY, cols, 0.2, 0.1);
          rgb = lerp3(rgb, refl, wet * 0.15);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.1);
    ctx.putImageData(img, 0, 0);
  },

  dense_forest(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 60;
    const horizon = 0.3 + rng() * 0.06;
    const floor = 0.78 + rng() * 0.05;
    const sunX = 0.35 + rng() * 0.3;
    const sunY = 0.12 + rng() * 0.08;
    const sunDir = norm3([sunX - 0.5, sunY - 0.2, 0.5]);

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        const cn = (fbm(noise, u * 1.8 + off, v * 0.8, 3) + 1) / 2;
        const rays = Math.max(0, 1 - Math.hypot(u - sunX, (v - sunY) * 1.35) * 2.2);
        let rgb;

        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, cn * 0.35, cn * 0.2);
          rgb = lerp3(rgb, [255, 248, 220], rays * 0.18 * (1 - v / horizon));
        } else if (v < floor) {
          rgb = lerp3(cols[2], cols[1], fbm(noise, u * 8 + off, v * 6, 3) * 0.45 + 0.25);
          for (let L = 0; L < 6; L++) {
            const depth = L / 6;
            const layerBase = floor - depth * 0.06;
            const treeH = 0.1 + fbm(noise, L * 0.8 + off, u * 3, 3) * (0.22 + depth * 0.12);
            const layerTop = layerBase - treeH;
            if (v < layerTop || v > layerBase) continue;
            const canopy = smoothstep(0.2, 0.78, fbm(noise, u * (14 + L * 2) + off, v * (9 + L), 5));
            const shadow = 1 - depth * 0.55;
            let col = lerp3(cols[2], cols[1], canopy * shadow + depth * 0.25);
            col = lerp3(col, [12, 28, 18], depth * 0.35 * (1 - canopy * 0.5));
            col = lerp3(col, [255, 240, 200], rays * 0.12 * (1 - depth) * canopy);
            col = fogBlend(col, cols[1], depth * 1.6, 0.42);
            rgb = lerp3(rgb, col, canopy * (0.62 - depth * 0.12));
          }
          rgb = enrichSurface(rgb, noise, fbm, u, v, off + 2, 0.12);
          if (v > floor - 0.04) {
            const bark = fbm(noise, u * 40 + off, v * 18, 3);
            const n = norm3([bark * 0.25, 0.85, 0.45]);
            rgb = lerp3(rgb, shadeLit(lerp3(cols[1], cols[0], 0.38), n, sunDir, 0.16, 0.58, null, 0), 0.35);
          }
        } else {
          rgb = lerp3(cols[1], cols[0], 0.42 + fbm(noise, u * 16, v * 16, 2) * 0.2);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  desert_dunes(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 40;
    const horizon = 0.34 + rng() * 0.08;
    const sunX = 0.55 + rng() * 0.25;
    const sunY = 0.16 + rng() * 0.1;
    const sunDir = norm3([sunX - 0.5, sunY - 0.25, 0.6]);

    const hm = buildHeightMap(W, H, (u) => {
      const [wu] = warpUV(noise, fbm, u, 0.5, off, 0.04);
      return horizon + ridgedFbm(noise, fbm, wu * 1.5, 0.42, 5, off) * 0.13
        + fbm(noise, wu * 3.2 + off, 1.2, 4) * 0.06
        + fbm(noise, wu * 8 + off, 2.5, 2) * 0.018;
    });

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, 0.05, 0);
        } else {
          const dune = hmAt(hm, W, H, x, y);
          const ripple = fbm(noise, u * 28, v * 28, 3);
          if (v >= dune) {
            const n = normalFromHm(hm, W, H, x, y, 4);
            const lit = 0.5 + dot3(n, sunDir) * 0.55 + ripple * 0.12;
            rgb = lerp3(cols[1], cols[2], lit);
            rgb = lerp3(rgb, cols[cols.length - 1], Math.max(0, lit - 0.65) * 0.45);
            rgb = shadeLit(rgb, n, sunDir, 0.25, 0.5, [255, 250, 230], 24);
            rgb = enrichSurface(rgb, noise, fbm, u, v, off, 0.13);
          } else {
            rgb = lerp3(cols[2], cols[1], (dune - v) / (dune - horizon));
            rgb = fogBlend(rgb, cols[1], (dune - v) * 2, 0.5);
          }
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  rainy_street(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 30;
    const horizon = 0.4 + rng() * 0.06;
    const street = 0.74 + rng() * 0.04;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        const mist = fbm(noise, u * 1.2 + off, v * 0.8, 3) * 0.15;
        if (v < horizon) {
          rgb = lerp3(cols[0], cols[1], Math.pow(v / horizon, 0.85));
          rgb = fogBlend(rgb, cols[1], (horizon - v) * 1.5, 0.25);
        } else if (v < street) {
          const band = Math.floor(u * 24 + off * 0.05);
          const bx = (u * 24 + off * 0.05) % 1;
          const h = 0.18 + fbm(noise, band, 1, 3) * 0.38;
          const top = street - h;
          rgb = v >= top
            ? lerp3(cols[0], cols[1], 0.32 + bx * 0.25 + mist)
            : lerp3(cols[1], cols[2], (v - horizon) / (top - horizon));
          if (v >= top && rngFrom(x >> 2, y >> 2, band) > 0.55) {
            rgb = lerp3(rgb, cols[cols.length - 1], 0.48);
          }
        } else {
          const persp = Math.abs(u - 0.5);
          const puddle = fbm(noise, u * 14, v * 14, 2);
          rgb = lerp3(cols[0], cols[1], persp * 1.1 + puddle * 0.25);
          rgb = lerp3(rgb, cols[cols.length - 1], Math.max(0, 0.28 - persp) * 0.4);
          rgb = lerp3(rgb, lerp3(cols[0], cols[1], 0.5), puddle * 0.2);
        }
        if (rngFrom(x, y, off) > 0.993) rgb = lerp3(rgb, [210, 220, 235], 0.55);
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.06);
    ctx.putImageData(img, 0, 0);
  },

  coastal_cliffs(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 55;
    const horizon = 0.28 + rng() * 0.06;
    const seaY = 0.56 + rng() * 0.05;
    const sunX = 0.7 + rng() * 0.2;
    const sunY = 0.1 + rng() * 0.08;
    const sunDir = norm3([0.35, -0.15, 0.65]);

    const hm = buildHeightMap(W, H, (u, v) => {
      if (v < horizon) return 0;
      return seaY - 0.06 - u * 0.18 + fbm(noise, u * 2.2 + off, 1, 5) * 0.1
        + fbm(noise, u * 6 + off, v * 3, 3) * 0.03;
    });

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, 0.12, 0.08);
        } else if (v < seaY) {
          const cliff = hmAt(hm, W, H, x, y);
          if (v >= cliff) {
            const n = normalFromHm(hm, W, H, x, y, 3.8);
            const rock = fbm(noise, u * 18, v * 18, 4);
            const base = lerp3(cols[1], cols[0], (v - cliff) / (seaY - cliff));
            rgb = shadeLit(lerp3(base, cols[2], rock * 0.3), n, sunDir, 0.2, 0.72, null, 0);
            const grass = Math.max(0, 1 - (v - cliff) * 8) * fbm(noise, u * 30, cliff * 30, 2);
            rgb = lerp3(rgb, cols[2], grass * 0.35);
          } else {
            rgb = lerp3(cols[2], cols[1], 0.35);
            rgb = fogBlend(rgb, cols[1], (cliff - v) * 2.5, 0.5);
          }
        } else {
          const wave = Math.sin(u * 100 + fbm(noise, u * 5, v * 7 + off, 3) * 6) * 0.5 + 0.5;
          const depth = (v - seaY) / (1 - seaY);
          rgb = lerp3(cols[2], cols[3] || cols[1], wave * 0.4);
          rgb = lerp3(rgb, cols[0], depth * 0.85);
          const foam = Math.max(0, 1 - Math.abs(wave - 0.88) * 22);
          rgb = lerp3(rgb, [245, 252, 255], foam * 0.55);
          rgb = enrichSurface(rgb, noise, fbm, u, v, off, v < seaY + 0.02 ? 0.06 : 0.1);
          const spec = Math.max(0, 1 - Math.abs(u - sunX) * 6 - depth * 4);
          rgb = lerp3(rgb, [255, 255, 250], spec * 0.15);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  starry_night(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 100;
    const horizon = 0.52 + rng() * 0.1;

    const hm = buildHeightMap(W, H, (u) =>
      horizon + fbm(noise, u * 2.4 + off, 0, 4) * 0.14 + fbm(noise, u * 5 + off, 1, 2) * 0.04
    );

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        if (v < horizon) {
          rgb = lerp3(cols[0], cols[1], Math.pow(v / horizon, 0.55));
          const star = rngFrom(x * 3 + off, y * 3, 1);
          if (star > 0.962) rgb = lerp3(rgb, [255, 255, 255], (star - 0.962) * 22);
          if (star > 0.994) rgb = lerp3(rgb, cols[cols.length - 1], 0.4);
          const neb = fbm(noise, u * 2 + off, v * 2, 4);
          if (neb > 0.15) rgb = lerp3(rgb, cols[cols.length - 1], (neb - 0.15) * 0.55);
          const milky = Math.max(0, 1 - Math.abs(v - horizon * 0.55) * 5) * fbm(noise, u * 4, v * 3, 2);
          rgb = lerp3(rgb, [200, 210, 255], milky * 0.12);
        } else {
          const hill = hmAt(hm, W, H, x, y);
          rgb = v >= hill
            ? lerp3(cols[1], cols[0], fbm(noise, u * 12, v * 12, 3) * 0.45)
            : lerp3(cols[2], cols[1], (hill - v) / (hill - horizon));
          if (v < hill) rgb = lerp3(rgb, [10, 15, 30], 0.25);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.05);
    ctx.putImageData(img, 0, 0);
  },

  wheat_field(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 40;
    const horizon = 0.36 + rng() * 0.06;
    const sunX = 0.4 + rng() * 0.35;
    const sunY = 0.14 + rng() * 0.08;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, fbm(noise, u * 2, v, 2) * 0.12, 0);
        } else {
          const wind = fbm(noise, u * 5 + off * 0.1, v * 2, 2);
          const rows = Math.sin(u * 260 + wind * 5 + v * 8) * 0.5 + 0.5;
          const stalk = Math.sin(u * 520 + wind * 8) * 0.5 + 0.5;
          rgb = lerp3(cols[1], cols[2], rows * 0.6 + (v - horizon) * 0.75);
          rgb = lerp3(rgb, cols[0], stalk * 0.15);
          rgb = lerp3(rgb, cols[cols.length - 1], Math.max(0, rows - 0.72) * 0.35);
          rgb = enrichSurface(rgb, noise, fbm, u, v, off, 0.11);
          rgb = fogBlend(rgb, cols[1], (v - horizon) * 1.2, 0.2);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  vinyl_closeup(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const cx = 0.42 + rng() * 0.12;
    const cy = 0.45 + rng() * 0.1;
    const R = 0.3 + rng() * 0.06;
    const labelR = R * 0.38;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb = lerp3(cols[0], cols[1], v * 0.55 + fbm(noise, u * 3, v * 3, 2) * 0.1);
        const dx = u - cx;
        const dy = (v - cy) * (W / H);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);

        if (dist < R) {
          const groove = Math.sin(dist * 480 + angle * 2) * 0.5 + 0.5;
          const micro = fbm(noise, angle * 3, dist * 40, 2);
          rgb = lerp3([10, 10, 14], [32, 32, 38], groove * 0.45 + micro * 0.2);
          if (dist < labelR) {
            const label = fbm(noise, angle * 2, dist * 20, 3);
            rgb = lerp3(cols[cols.length - 1], cols[2], label * 0.4);
          }
          if (dist < R * 0.07) rgb = [14, 14, 18];
          const spec = Math.max(0, 1 - Math.hypot(u - 0.72, v - 0.28) * 2.5);
          rgb = lerp3(rgb, [255, 255, 255], spec * 0.18 * (1 - dist / R));
        }
        const light = Math.max(0, 1 - Math.hypot(u - 0.78, v - 0.22) * 2.2);
        rgb = lerp3(rgb, cols[cols.length - 1], light * 0.1);
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.07);
    ctx.putImageData(img, 0, 0);
  },

  aurora_sky(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 70;
    const horizon = 0.56 + rng() * 0.08;

    const hm = buildHeightMap(W, H, (u) =>
      horizon + fbm(noise, u * 2 + off, 0, 4) * 0.12
    );

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb = lerp3(cols[0], cols[1], Math.pow(v / horizon, 0.48));
        if (v < horizon * 0.88) {
          const band = Math.sin(u * 9 + fbm(noise, u * 3 + off, v * 2, 4) * 5) * 0.5 + 0.5;
          const curtain = Math.max(0, 1 - Math.abs(v - horizon * 0.42) * 5.5) * band;
          const curtain2 = Math.max(0, 1 - Math.abs(v - horizon * 0.55) * 7) * (1 - band) * 0.6;
          rgb = lerp3(rgb, cols[cols.length - 1], curtain * 0.7);
          rgb = lerp3(rgb, cols[2], curtain * 0.4 + curtain2 * 0.5);
        }
        if (v >= horizon) {
          const hill = hmAt(hm, W, H, x, y);
          rgb = v >= hill
            ? lerp3(cols[1], cols[0], 0.48 + fbm(noise, u * 14, v * 14, 2) * 0.2)
            : lerp3(cols[2], cols[1], (hill - v) / (hill - horizon));
        }
        if (v < horizon && rngFrom(x, y, off) > 0.968) rgb = lerp3(rgb, [255, 255, 255], 0.85);
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  snow_peaks(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 65;
    const horizon = 0.38 + rng() * 0.06;
    const sunX = 0.65 + rng() * 0.2;
    const sunY = 0.12 + rng() * 0.08;
    const sunDir = norm3([sunX - 0.5, sunY - 0.2, 0.55]);

    const hm = buildHeightMap(W, H, (u, v) => {
      if (v < horizon) return 0;
      const p1 = horizon + ridgedFbm(noise, fbm, u * 2.1 + off, 0.28, 6, off) * 0.3;
      const p2 = horizon + ridgedFbm(noise, fbm, u * 1.1 + off + 5, 0.58, 5, off + 2) * 0.19;
      return Math.max(p1, p2);
    });

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        const cn = (fbm(noise, u * 2 + off, v, 3) + 1) / 2;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, cn * 0.5, cn * 0.3);
        } else {
          const peak = hmAt(hm, W, H, x, y);
          if (v >= peak) {
            const n = normalFromHm(hm, W, H, x, y, 4);
            const rock = fbm(noise, u * 20, v * 20, 3);
            const snowLine = peak + 0.04 + rock * 0.06;
            if (v < snowLine) {
              rgb = shadeLit(lerp3(cols[1], cols[0], rock * 0.5), n, sunDir, 0.2, 0.65, null, 0);
            } else {
              rgb = shadeLit([248, 250, 255], n, sunDir, 0.45, 0.55, [255, 255, 255], 30);
              const shadow = fbm(noise, u * 15, v * 15, 2);
              rgb = lerp3(rgb, cols[2], shadow * 0.15);
            }
            rgb = fogBlend(rgb, cols[1], (v - peak) * 3, 0.45);
          } else {
            rgb = lerp3(cols[2], cols[1], (peak - v) / (peak - horizon));
            rgb = fogBlend(rgb, [220, 230, 245], (peak - v) * 2, 0.6);
          }
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  autumn_river(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 45;
    const horizon = 0.34 + rng() * 0.06;
    const riverY = 0.62 + rng() * 0.05;
    const sunX = 0.3 + rng() * 0.4;
    const sunY = 0.15 + rng() * 0.08;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        const bank = riverY - 0.08 + fbm(noise, u * 1.5 + off, 0.5, 4) * 0.06;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, 0.2, 0.1);
        } else if (v < bank) {
          const tree = Math.floor(u * 36 + off) % 36;
          const tx = (u * 36 + off) % 1;
          const th = 0.14 + fbm(noise, tree, 0, 2) * 0.28;
          const top = bank - th;
          const foliage = fbm(noise, u * 10 + off, v * 8, 3);
          const autumn = rngFrom(tree, 2, 1);
          const leafCol = autumn > 0.66 ? cols[cols.length - 1] : autumn > 0.33 ? cols[2] : cols[1];
          if (v < top) {
            rgb = lerp3(leafCol, cols[0], foliage * 0.35);
            rgb = fogBlend(rgb, cols[1], (top - v) * 2, 0.35);
          } else {
            rgb = lerp3(cols[0], cols[1], tx * 0.5);
          }
        } else {
          const depth = (v - bank) / (1 - bank);
          const flow = Math.sin(u * 80 + fbm(noise, u * 6, v * 8 + off, 2) * 4) * 0.5 + 0.5;
          rgb = lerp3(cols[2], cols[1], flow * 0.35 + depth * 0.4);
          const refV = bank - (v - bank) * 0.6;
          if (refV < horizon) {
            const ref = skyAt(u, refV, horizon, sunX, sunY, cols, 0.15, 0);
            rgb = lerp3(rgb, ref, 0.28);
          }
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  },

  misty_valley(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 55;
    const horizon = 0.32 + rng() * 0.05;
    const floor = 0.75 + rng() * 0.05;

    const hm = buildHeightMap(W, H, (u) =>
      floor - 0.05 - fbm(noise, u * 1.8 + off, 0.4, 5) * 0.35
        - fbm(noise, u * 4 + off, 1, 3) * 0.08
    );

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        const fogLayer = fbm(noise, u * 1.5 + off, v * 0.6, 4);
        if (v < horizon) {
          rgb = lerp3(cols[0], cols[1], Math.pow(v / horizon, 0.7));
        } else {
          const ridge = hmAt(hm, W, H, x, y);
          const dist = Math.max(0, v - ridge);
          rgb = lerp3(cols[2], cols[1], fbm(noise, u * 8, v * 6, 3) * 0.5 + 0.3);
          rgb = fogBlend(rgb, [230, 235, 240], dist * 2.5 + fogLayer * 0.4, 0.55);
          if (v < ridge) {
            rgb = lerp3(cols[1], cols[0], (ridge - v) / (ridge - horizon));
            rgb = fogBlend(rgb, [240, 242, 248], (ridge - v) * 3, 0.65);
          }
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.04);
    ctx.putImageData(img, 0, 0);
  },

  studio_desk(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 20;
    const deskY = 0.62 + rng() * 0.06;
    const lampX = 0.72 + rng() * 0.15;
    const lampY = 0.18 + rng() * 0.08;
    const micX = 0.38 + rng() * 0.12;
    const micTop = deskY - 0.22;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb = lerp3(cols[0], cols[1], v * 0.4 + fbm(noise, u * 2, v * 2, 2) * 0.08);

        const lampGlow = Math.max(0, 1 - Math.hypot(u - lampX, v - lampY) * 2.8);
        rgb = lerp3(rgb, cols[cols.length - 1], lampGlow * 0.35 * (1 - v));

        if (v >= deskY) {
          const wood = fbm(noise, u * 18 + off, v * 18, 3);
          rgb = lerp3(cols[1], cols[0], wood * 0.45 + 0.25);
          const obj = Math.abs(u - 0.55) < 0.08 && v < deskY + 0.06;
          if (obj) rgb = lerp3(rgb, cols[2], 0.6);
        }

        const micDist = Math.hypot(u - micX, (v - (micTop + deskY) / 2) * 1.2);
        if (v > micTop && v < deskY && Math.abs(u - micX) < 0.025 + (deskY - v) * 0.08) {
          rgb = lerp3(rgb, [40, 42, 48], 0.85);
        }
        if (v > micTop - 0.04 && v < micTop + 0.02 && Math.hypot(u - micX, v - micTop) < 0.045) {
          rgb = lerp3(rgb, [180, 185, 195], 0.9);
        }

        const bokeh = rngFrom(x >> 4, y >> 4, off);
        if (bokeh > 0.92 && v < deskY) rgb = lerp3(rgb, cols[cols.length - 1], (bokeh - 0.92) * 8);

        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm, 0.09);
    ctx.putImageData(img, 0, 0);
  },

  ocean_sunrise(ctx, pal, noise, fbm, rng, W, H) {
    const cols = palRgb(pal);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const off = rng() * 35;
    const horizon = 0.48 + rng() * 0.05;
    const sunX = 0.48 + rng() * 0.08;
    const sunY = 0.22 + rng() * 0.06;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        let rgb;
        if (v < horizon) {
          rgb = skyAt(u, v, horizon, sunX, sunY, cols, fbm(noise, u * 2, v, 2) * 0.2, 0);
          const beam = Math.max(0, 1 - Math.abs(u - sunX) * 4) * (1 - v / horizon);
          rgb = lerp3(rgb, cols[cols.length - 1], beam * 0.25);
        } else {
          const depth = (v - horizon) / (1 - horizon);
          const wave = Math.sin(u * 110 + fbm(noise, u * 4, v * 6 + off, 3) * 5) * 0.5 + 0.5;
          rgb = lerp3(cols[2], cols[1], wave * 0.3 + depth * 0.5);
          const refV = horizon - (v - horizon) * 0.9;
          if (refV > 0) {
            const ref = skyAt(u, refV, horizon, sunX, sunY, cols, 0.1, 0);
            rgb = lerp3(rgb, ref, 0.42 - depth * 0.15);
          }
          const spec = Math.max(0, 1 - Math.abs(u - sunX) * 7 - depth * 5);
          rgb = lerp3(rgb, cols[cols.length - 1], spec * 0.3);
          rgb = enrichSurface(rgb, noise, fbm, u, v, off, 0.09);
        }
        putPx(d, (y * W + x) * 4, rgb);
      }
    }
    postProcess(d, W, H, noise, fbm);
    ctx.putImageData(img, 0, 0);
  }
};

const SCENE_NAMES = Object.keys(SCENES);

const GENRE_BIAS = {
  Pop: { mountain_lake: 2, wheat_field: 2, ocean_sunrise: 2, coastal_cliffs: 1.5 },
  Rock: { coastal_cliffs: 2.5, city_twilight: 2, snow_peaks: 2, starry_night: 1.5 },
  'Hip-Hop': { rainy_street: 3, city_twilight: 2.5, studio_desk: 1.5 },
  Jazz: { rainy_street: 2, city_twilight: 2, studio_desk: 2.5, vinyl_closeup: 2 },
  Classical: { mountain_lake: 2.5, snow_peaks: 2, misty_valley: 2, aurora_sky: 1.5 },
  Electronic: { aurora_sky: 2.5, starry_night: 2, city_twilight: 2 },
  'R&B': { city_twilight: 2, studio_desk: 2, ocean_sunrise: 2, vinyl_closeup: 1.5 },
  Country: { wheat_field: 3, desert_dunes: 2, autumn_river: 2.5 },
  Blues: { rainy_street: 2.5, city_twilight: 2, misty_valley: 1.5 },
  Reggae: { coastal_cliffs: 3, ocean_sunrise: 2.5, desert_dunes: 1.5 },
  Soul: { city_twilight: 2, studio_desk: 2, vinyl_closeup: 2, wheat_field: 1.5 },
  Folk: { dense_forest: 3, autumn_river: 2.5, misty_valley: 2, mountain_lake: 2 },
  Indie: { dense_forest: 2.5, autumn_river: 2.5, coastal_cliffs: 2 },
  Metal: { snow_peaks: 2.5, starry_night: 2, coastal_cliffs: 2, aurora_sky: 1.5 },
  Punk: { city_twilight: 2.5, rainy_street: 2.5 },
  Funk: { vinyl_closeup: 3, studio_desk: 2, city_twilight: 2 },
  Latin: { coastal_cliffs: 2.5, ocean_sunrise: 2, desert_dunes: 2 },
  Disco: { city_twilight: 2.5, vinyl_closeup: 2.5, aurora_sky: 2 },
  'Lo-Fi': { rainy_street: 2.5, dense_forest: 2, misty_valley: 2, studio_desk: 2 },
  Trap: { rainy_street: 3, city_twilight: 2.5, studio_desk: 1.5 },
  Synthwave: { aurora_sky: 3, starry_night: 2.5, city_twilight: 2 },
  Drill: { rainy_street: 3, city_twilight: 2.5 }
};

function pickPhotoScene(rng, genreKey) {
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

function drawPhotoScene(ctx, name, pal, noise, fbm, rng, W, H, opts = {}) {
  const prev = postProcess.light;
  postProcess.light = !!opts.lightPost;
  const fn = SCENES[name];
  if (fn) fn(ctx, pal, noise, fbm, rng, W, H);
  postProcess.light = prev;
}

function renderPhotoCover(sceneName, pal, noise, fbm, rng, W, H) {
  const bW = Math.round(W * RENDER_SCALE);
  const bH = Math.round(H * RENDER_SCALE);
  const big = createCanvas(bW, bH);
  const bctx = big.getContext('2d');
  drawPhotoScene(bctx, sceneName, pal, noise, fbm, rng, bW, bH);
  const out = createCanvas(W, H);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(big, 0, 0, W, H);
  return out;
}

module.exports = { SCENE_NAMES, pickPhotoScene, drawPhotoScene, renderPhotoCover, RENDER_SCALE };
