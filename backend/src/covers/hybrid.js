const { createCanvas } = require('canvas');
const { finishCover, addSoftClouds, addForestMist, addRainStreaks, drawForestLayer, drawAurora, drawMountainLayer } = require('./paint');
const { drawPhotoScene } = require('./photoreal');

const PHOTO_ALIAS = {
  mountain_lake: 'mountain_lake',
  ocean_sunset: 'ocean_sunrise',
  forest_mist: 'dense_forest',
  city_twilight: 'city_twilight',
  desert_dunes: 'desert_dunes',
  snow_alps: 'snow_peaks',
  rainy_street: 'rainy_street',
  aurora_night: 'aurora_sky',
  golden_field: 'wheat_field',
  coastal_cliffs: 'coastal_cliffs',
  autumn_river: 'autumn_river',
  starry_hills: 'starry_night',
  studio_glow: 'studio_desk',
  vinyl_table: 'vinyl_closeup'
};

function rgba(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function applyPaintOverlays(ctx, scene, pal, rng, W, H, flags = {}) {
  if (flags.clouds) {
    addSoftClouds(ctx, W, H, rng, H * (0.38 + rng() * 0.12));
  }

  if (flags.mist) {
    if (scene === 'forest_mist') {
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawForestLayer(ctx, W, H, pal, rng, H * 0.78, 0.35, 10);
      ctx.restore();
    }
    addForestMist(ctx, W, H);
  }

  if (flags.rain) addRainStreaks(ctx, W, H, rng, 50 + (rng() * 40 | 0));

  if (flags.mountains) {
    ctx.save();
    ctx.globalAlpha = 0.22 + rng() * 0.12;
    drawMountainLayer(ctx, W, H, pal, rng, H * (0.56 + rng() * 0.08), 0.07 + rng() * 0.05, 0, 1, 0.4);
    ctx.restore();
  }

  if (flags.aurora) {
    ctx.save();
    ctx.globalAlpha = 0.5 + rng() * 0.2;
    drawAurora(ctx, W, H, pal, rng, 0.55 + rng() * 0.1);
    ctx.restore();
  }

  if (flags.sunBeam && scene === 'ocean_sunset') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.15 + rng() * 0.1;
    const bx = W * (0.3 + rng() * 0.4);
    const beam = ctx.createLinearGradient(bx, 0, bx, H * 0.55);
    beam.addColorStop(0, rgba(pal[pal.length - 1], 0.7));
    beam.addColorStop(1, rgba(pal[pal.length - 1], 0));
    ctx.fillStyle = beam;
    ctx.fillRect(bx - W * 0.12, 0, W * 0.24, H * 0.55);
    ctx.restore();
  }

  if (flags.cityGlow && scene === 'city_twilight') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.08;
    const gx = W * (0.65 + rng() * 0.25);
    const gy = H * (0.22 + rng() * 0.12);
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.28);
    glow.addColorStop(0, rgba(pal[pal.length - 1], 1));
    glow.addColorStop(1, rgba(pal[pal.length - 1], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  if (flags.studioLamp && scene === 'studio_glow') {
    const lampX = W * (0.68 + rng() * 0.18);
    const lampY = H * (0.14 + rng() * 0.1);
    const lg = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, W * 0.38);
    lg.addColorStop(0, rgba(pal[pal.length - 1], 0.35));
    lg.addColorStop(1, rgba(pal[pal.length - 1], 0));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
  }
}

function renderHybridCover(variant, palette, noise, fbm, rng, W, H) {
  const scene = variant.scene;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;

  const photoScene = PHOTO_ALIAS[scene] || scene;
  drawPhotoScene(ctx, photoScene, palette, noise, fbm, rng, W, H, { lightPost: true });
  applyPaintOverlays(ctx, scene, palette, rng, W, H, variant.flags || {});
  finishCover(ctx, W, H, palette, rng);

  return canvas;
}

module.exports = { PHOTO_ALIAS, renderHybridCover, applyPaintOverlays };
