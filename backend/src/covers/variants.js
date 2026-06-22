const { SCENE_NAMES: LEGACY_SCENES } = require('./scenes');
const { SCENE_NAMES: PAINT_SCENES } = require('./paint');
const { SCENE_NAMES: PHOTO_SCENES } = require('./photoreal');

const VARIANT_COUNT = 200;

const ABSTRACT_STYLES = [
  'nebula', 'aurora', 'marble', 'ridges', 'plasma', 'clouds', 'cells', 'ripple',
  'rings', 'mosaic', 'lowpoly', 'halftone', 'wireframe', 'mountains', 'horizon',
  'forest', 'night', 'waves', 'desert', 'cascade', 'beach', 'flowers', 'lightning',
  'lake', 'meadow', 'snowfield', 'barn', 'misty_pier', 'cliff_coast', 'cherry_path',
  'sailboat', 'vineyard', 'canyon', 'greenhouse', 'tulip_field', 'rainbow_field',
  'fog_forest', 'campfire', 'underwater', 'savanna', 'lighthouse', 'bridge',
  'skyline', 'street', 'neon_alley', 'subway', 'rooftop', 'highway', 'market',
  'graffiti', 'rain_window', 'lofi_room', 'jazz_club', 'cafe', 'library',
  'train', 'airplane', 'motorcycle', 'synthgrid', 'vinyl', 'dj_deck', 'astro',
  'concert', 'band', 'guitar', 'piano', 'headphones', 'microphone', 'studio',
  'dancer', 'orchestra', 'saxophone', 'pixel', 'duotone', 'lava', 'wood', 'fabric',
  'geometric', 'stripes', 'collage', 'splatter', 'sunburst', 'blobs', 'synthgrid'
];

function mulberry32(a) {
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFlags(id, renderer, scene) {
  const r = mulberry32(id * 9781 + 42);
  return {
    clouds: renderer === 'hybrid' && r() > 0.55,
    mist: scene === 'forest_mist' || (r() > 0.88),
    rain: scene === 'rainy_street' || (r() > 0.91),
    mountains: ['mountain_lake', 'coastal_cliffs', 'snow_alps'].includes(scene) && r() > 0.35,
    aurora: scene === 'aurora_night' && r() > 0.25,
    sunBeam: scene === 'ocean_sunset' && r() > 0.4,
    cityGlow: scene === 'city_twilight' && r() > 0.65,
    studioLamp: scene === 'studio_glow',
    vinylSpec: false
  };
}

function buildVariants() {
  const variants = [];
  const slots = [];

  for (let i = 0; i < 72; i++) slots.push('hybrid');
  for (let i = 0; i < 48; i++) slots.push('legacy');
  for (let i = 0; i < 44; i++) slots.push('abstract');
  for (let i = 0; i < 22; i++) slots.push('paint');
  for (let i = 0; i < 14; i++) slots.push('photo');

  for (let id = 0; id < VARIANT_COUNT; id++) {
    const renderer = slots[id];
    let scene;

    switch (renderer) {
      case 'hybrid':
      case 'paint':
        scene = PAINT_SCENES[(id * 13 + id * id) % PAINT_SCENES.length];
        break;
      case 'photo':
        scene = PAINT_SCENES[(id * 11 + 5) % PAINT_SCENES.length];
        break;
      case 'legacy':
        scene = LEGACY_SCENES[(id * 17 + 3) % LEGACY_SCENES.length];
        break;
      case 'abstract':
        scene = ABSTRACT_STYLES[(id * 23 + 7) % ABSTRACT_STYLES.length];
        break;
      default:
        scene = PAINT_SCENES[0];
    }

    variants.push({
      id,
      renderer,
      scene,
      flags: buildFlags(id, renderer, scene)
    });
  }

  return variants;
}

const VARIANTS = buildVariants();

function hashVariantIndex(seed, genreKey) {
  const s = `${seed}|${genreKey}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % VARIANT_COUNT;
}

function pickVariant(seed, genreKey) {
  return VARIANTS[hashVariantIndex(seed, genreKey)];
}

module.exports = {
  VARIANT_COUNT,
  VARIANTS,
  pickVariant,
  ABSTRACT_STYLES,
  PAINT_SCENES,
  PHOTO_SCENES,
  LEGACY_SCENES
};
