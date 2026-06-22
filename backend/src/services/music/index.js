const { Scale, Chord, Progression, Note } = require('tonal');
const { makeRng } = require('../../lib/rng');
const { getProfile } = require('./genres');

const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const MAJOR_PROGRESSIONS = [
  ['I', 'V', 'vi', 'IV'],
  ['I', 'IV', 'V', 'IV'],
  ['vi', 'IV', 'I', 'V'],
  ['I', 'iii', 'IV', 'V'],
  ['IV', 'I', 'V', 'vi'],
  ['I', 'vi', 'IV', 'V']
];
const MINOR_PROGRESSIONS = [
  ['i', 'VI', 'III', 'VII'],
  ['i', 'iv', 'v', 'i'],
  ['i', 'VII', 'VI', 'VII'],
  ['i', 'iv', 'VII', 'III'],
  ['i', 'v', 'VI', 'iv'],
  ['VI', 'VII', 'i', 'i']
];

const JAZZ_PROGRESSIONS = [
  ['ii7', 'V7', 'Imaj7', 'Imaj7'],
  ['Imaj7', 'vi7', 'ii7', 'V7'],
  ['ii7', 'V7', 'iii7', 'vi7'],
  ['i7', 'iv7', 'V7', 'i7']
];

const MODAL_PROGRESSIONS = [
  ['i', 'bVII', 'bVI', 'bVII'],
  ['i', 'bIII', 'bVII', 'i'],
  ['i', 'iv', 'bVI', 'VII'],
  ['i', 'bVII', 'i', 'bVI']
];
const TRAP_PROGRESSIONS = [
  ['i', 'VI', 'III', 'VII'],
  ['i', 'VII', 'VI', 'VII'],
  ['i', 'i', 'VI', 'III'],
  ['i', 'iv', 'VI', 'VII']
];
const SIMPLE_MAJOR = [
  ['I', 'V', 'vi', 'IV'],
  ['I', 'IV', 'V', 'I'],
  ['vi', 'IV', 'I', 'V']
];
const SIMPLE_MINOR = [
  ['i', 'VII', 'VI', 'VII'],
  ['i', 'v', 'VI', 'III'],
  ['i', 'VI', 'III', 'VII']
];

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}
function randInt(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}
function pickField(v, rng) {
  if (v == null) return null;
  return Array.isArray(v) ? v[Math.floor(rng() * v.length)] : v;
}

const PRODUCTION_ARCHETYPES = {
  'dark-pop': {
    lead: 'synth-pluck', comp: null, bass: '808', pad: 'synth-pad',
    groove: 'halftime', compStyle: 'block', bassStyle: 'syncopated', drumKit: 'trap',
    bpm: [58, 88], mode: 'minor', density: 0.28, melodyMode: 'hook', harmonyStyle: 'trap',
    melodySparse: true, leadSkip: 0.15, doubleLeadOctave: false, reverb: 2.6, delay: 0.04,
    leadOct: 4, padChance: 0.88, beatOnlyIntro: true
  },
  'ru-trap': {
    lead: ['synth-pluck', 'piano'], comp: [null, 'synth-keys'], bass: '808',
    pad: [null, 'synth-pad'], groove: 'trap', compStyle: 'block', bassStyle: 'syncopated',
    drumKit: 'trap', bpm: [128, 158], mode: 'minor', density: 0.3, melodyMode: 'hook',
    harmonyStyle: 'trap', melodySparse: true, leadSkip: 0.1, leadOnlyInChorus: true,
    reverb: 0.9, delay: 0.12, leadOct: 5, padChance: 0.25, beatOnlyIntro: true
  },
  'electro-club': {
    lead: 'synth-saw', comp: 'synth-keys', bass: 'synth-bass', pad: 'synth-pad',
    groove: 'four', compStyle: 'arp', bassStyle: 'octave', drumKit: 'acoustic',
    bpm: [122, 138], density: 0.8, melodyMode: 'arp', harmonyStyle: 'modal',
    reverb: 1.2, delay: 0.26, leadOct: 5, padChance: 0.55, leadSkip: 0.05
  },
  'synthwave': {
    lead: 'synth-saw', comp: 'synth-keys', bass: 'synth-bass', pad: 'synth-pad',
    groove: 'modern', compStyle: 'arp', bassStyle: 'octave', drumKit: 'acoustic',
    bpm: [92, 118], mode: 'minor', density: 0.72, melodyMode: 'arp', harmonyStyle: 'modal',
    reverb: 2.1, delay: 0.32, leadOct: 5, padChance: 0.92, leadSkip: 0.08
  },
  'lofi-beat': {
    lead: ['piano', 'guitar-nylon', 'xylophone'], comp: ['piano', null], bass: ['contrabass', 'bass-electric'],
    pad: ['harmonium', null], groove: 'lofi', compStyle: 'block', bassStyle: 'root',
    drumKit: 'acoustic', bpm: [64, 88], density: 0.42, melodyMode: 'melodic', harmonyStyle: 'jazz',
    melodySparse: true, reverb: 2.3, delay: 0.1, leadOct: 5, padChance: 0.35, leadSkip: 0.12
  },
  'live-band': {
    lead: ['guitar-electric', 'guitar-acoustic', 'piano', 'saxophone'],
    comp: ['guitar-electric', 'piano', 'guitar-acoustic'], bass: 'bass-electric', pad: null,
    groove: ['rock', 'soul', 'modern'], compStyle: ['power', 'block', 'comp'], bassStyle: ['eighths', 'root'],
    drumKit: 'acoustic', bpm: [88, 148], density: 0.68, melodyMode: 'melodic', harmonyStyle: 'standard',
    reverb: 1.2, delay: 0.06, leadOct: 4, padChance: 0, leadSkip: 0.06, doubleLeadOctave: true
  },
  'drill-dark': {
    lead: ['synth-pluck', 'piano'], comp: null, bass: '808', pad: [null, 'synth-pad'],
    groove: 'drill', compStyle: 'block', bassStyle: 'syncopated', drumKit: 'trap',
    bpm: [140, 152], mode: 'minor', density: 0.28, melodyMode: 'hook', harmonyStyle: 'trap',
    melodySparse: true, leadSkip: 0.12, leadOnlyInChorus: true, reverb: 0.8, delay: 0.08,
    leadOct: 4, padChance: 0.2, beatOnlyIntro: true
  },
  'orchestral': {
    lead: ['violin', 'cello', 'piano', 'flute'], comp: ['piano', 'harp'], bass: ['cello', 'contrabass'],
    pad: ['violin', 'french-horn', null], groove: 'ballad', compStyle: ['arp', 'block'], bassStyle: 'root',
    drumKit: 'none', bpm: [56, 92], density: 0.55, melodyMode: 'melodic', harmonyStyle: 'standard',
    reverb: 3.4, delay: 0, leadOct: 5, padChance: 0.7, leadSkip: 0.05
  },
  'funk-groove': {
    lead: ['guitar-electric', 'saxophone', 'trumpet'], comp: ['guitar-electric', 'piano'],
    bass: 'bass-electric', pad: null, groove: 'funk', compStyle: 'comp', bassStyle: 'funk',
    drumKit: 'acoustic', bpm: [96, 124], density: 0.82, melodyMode: 'stab', harmonyStyle: 'standard',
    reverb: 1.0, delay: 0.05, leadOct: 4, padChance: 0, leadSkip: 0.04
  },
  'ambient-minimal': {
    lead: ['synth-pluck', 'piano', 'harp'], comp: null, bass: ['808', 'synth-bass'],
    pad: 'synth-pad', groove: 'halftime', compStyle: 'block', bassStyle: 'root',
    drumKit: 'trap', bpm: [52, 74], mode: 'minor', density: 0.22, melodyMode: 'sparse',
    harmonyStyle: 'modal', melodySparse: true, leadSkip: 0.35, reverb: 3.0, delay: 0.2,
    leadOct: 4, padChance: 0.98, beatOnlyIntro: true
  },
  
  'ref-bounce': {
    lead: ['xylophone', 'synth-keys'], comp: [null, 'synth-keys'], bass: '808',
    pad: null, groove: 'ref-bounce', compStyle: 'block', bassStyle: 'syncopated',
    drumKit: 'trap-synth', bpm: [142, 150], mode: 'minor', density: 0.34, melodyMode: 'hook',
    harmonyStyle: 'trap', melodySparse: false, leadSkip: 0.04, reverb: 1.1, delay: 0.1,
    leadOct: 5, padChance: 0, beatOnlyIntro: false, hookLen: 4
  },
  'ref-cloud': {
    lead: ['synth-pluck', 'harp', 'piano'], comp: [null, 'piano'], bass: '808',
    pad: ['synth-pad', null], groove: 'ref-cloud', compStyle: 'block', bassStyle: 'root',
    drumKit: 'trap-synth', bpm: [138, 148], mode: 'minor', density: 0.26, melodyMode: 'hook',
    harmonyStyle: 'trap', melodySparse: true, leadSkip: 0.08, reverb: 2.5, delay: 0.2,
    leadOct: 5, padChance: 0.55, beatOnlyIntro: true, hookLen: 3
  },
  'ref-hard': {
    lead: ['synth-pluck', null], comp: null, bass: '808', pad: null,
    groove: 'ref-hard', compStyle: 'block', bassStyle: 'syncopated',
    drumKit: 'trap-synth', bpm: [155, 168], mode: 'minor', density: 0.2, melodyMode: 'hook',
    harmonyStyle: 'trap', melodySparse: true, leadSkip: 0.42, reverb: 0.7, delay: 0.06,
    leadOct: 4, padChance: 0, beatOnlyIntro: true, hookLen: 2
  }
};

const REFERENCE_ARCHETYPES = ['ref-bounce', 'ref-cloud', 'ref-hard'];

const GENRE_ARCHETYPE_POOL = {
  Pop: ['dark-pop', 'electro-club', 'live-band', 'synthwave', 'ambient-minimal'],
  Rock: ['live-band', 'funk-groove'],
  'Hip-Hop': ['ru-trap', 'drill-dark', 'lofi-beat', 'dark-pop', 'ref-bounce', 'ref-cloud', 'ref-hard'],
  Jazz: ['funk-groove', 'live-band', 'lofi-beat'],
  Classical: ['orchestral'],
  Electronic: ['electro-club', 'synthwave', 'dark-pop', 'ambient-minimal'],
  'R&B': ['dark-pop', 'ru-trap', 'lofi-beat', 'funk-groove'],
  Country: ['live-band', 'lofi-beat'],
  Blues: ['live-band', 'funk-groove', 'lofi-beat'],
  Reggae: ['live-band', 'funk-groove'],
  Soul: ['funk-groove', 'live-band', 'lofi-beat'],
  Folk: ['live-band', 'orchestral', 'lofi-beat'],
  Indie: ['live-band', 'dark-pop', 'lofi-beat', 'synthwave'],
  Metal: ['live-band'],
  Punk: ['live-band'],
  Funk: ['funk-groove', 'live-band'],
  Latin: ['live-band', 'funk-groove'],
  Disco: ['electro-club', 'funk-groove', 'synthwave'],
  'Lo-Fi': ['lofi-beat', 'ambient-minimal', 'dark-pop'],
  Trap: ['ru-trap', 'drill-dark', 'dark-pop', 'ref-bounce', 'ref-cloud', 'ref-hard'],
  Synthwave: ['synthwave', 'electro-club'],
  Drill: ['drill-dark', 'ru-trap']
};

const DEFAULT_ARCHETYPE_POOL = ['live-band', 'lofi-beat', 'dark-pop'];

function pickArchetype(genreKey, rng) {
  const pool = GENRE_ARCHETYPE_POOL[genreKey] || DEFAULT_ARCHETYPE_POOL;
  return pool[Math.floor(rng() * pool.length)];
}

function enforceGenreInstruments(cfg, genreKey, rng) {
  const g = getProfile(genreKey);
  const isRef = REFERENCE_ARCHETYPES.includes(cfg.production);

  if (!isRef) {
    cfg.lead = pickField(g.lead, rng);
    cfg.comp = pickField(g.comp, rng);
    cfg.bass = pickField(g.bass, rng);
    cfg.pad = pickField(g.pad, rng);
  } else if (!cfg.bass) {
    cfg.bass = '808';
  }

  const beatArchetypes = ['ru-trap', 'drill-dark', 'dark-pop', ...REFERENCE_ARCHETYPES];
  const beatGenres = ['Hip-Hop', 'Trap', 'Drill', 'R&B', 'Lo-Fi'];
  if (beatArchetypes.includes(cfg.production) && beatGenres.includes(genreKey)) {
    cfg.drumKit = REFERENCE_ARCHETYPES.includes(cfg.production) ? 'trap-synth' : 'trap';
  } else {
    cfg.drumKit = g.drumKit;
  }

  
  if (cfg.bpm && g.bpm && !isRef) {
    const lo = Math.max(g.bpm[0], cfg.bpm[0]);
    const hi = Math.min(g.bpm[1], cfg.bpm[1]);
    cfg.bpm = lo <= hi ? [lo, hi] : [...g.bpm];
  }

  
  const no808 = ['Classical', 'Folk', 'Country', 'Jazz', 'Blues', 'Reggae', 'Soul', 'Latin'];
  if (no808.includes(genreKey) && cfg.bass === '808') cfg.bass = pickField(g.bass, rng);
  if (no808.includes(genreKey) && cfg.bass === 'synth-bass') cfg.bass = pickField(g.bass, rng);

  
  const synthIds = ['synth-saw', 'synth-pluck', 'synth-keys', 'synth-pad', 'synth-bass'];
  const genreAllowsSynth = [].concat(g.lead, g.comp, g.bass, g.pad).some(
    (i) => i && synthIds.includes(i)
  );
  if (!genreAllowsSynth) {
    if (cfg.lead && synthIds.includes(cfg.lead)) cfg.lead = pickField(g.lead, rng);
    if (cfg.comp && synthIds.includes(cfg.comp)) cfg.comp = pickField(g.comp, rng);
    if (cfg.pad && synthIds.includes(cfg.pad)) cfg.pad = pickField(g.pad, rng);
  }

  
  const acousticGenres = ['Classical', 'Folk', 'Country', 'Jazz', 'Blues', 'Reggae', 'Soul', 'Latin', 'Metal', 'Punk'];
  if (acousticGenres.includes(genreKey)) {
    if (cfg.harmonyStyle === 'trap') cfg.harmonyStyle = 'standard';
    const beatGrooves = ['trap', 'drill', 'halftime', 'ref-bounce', 'ref-cloud', 'ref-hard'];
    if (beatGrooves.includes(cfg.groove)) cfg.groove = pickField(g.groove, rng);
  }

  return cfg;
}

function progressionPool(cfg, mode, rng) {
  const style = cfg.harmonyStyle || 'standard';
  if (style === 'trap') return TRAP_PROGRESSIONS;
  if (style === 'modal') return MODAL_PROGRESSIONS;
  if (style === 'jazz') return JAZZ_PROGRESSIONS;
  if (style === 'simple') return mode === 'minor' ? SIMPLE_MINOR : SIMPLE_MAJOR;
  if (cfg.compStyle === 'comp') return JAZZ_PROGRESSIONS;
  return mode === 'minor' ? MINOR_PROGRESSIONS : MAJOR_PROGRESSIONS;
}

function buildHook(scale, chordPcSet, rng, len) {
  const hook = [];
  for (let i = 0; i < len; i++) {
    const idx = nearestChordTone(scale.midis, scale.midis[Math.floor(rng() * scale.midis.length)], chordPcSet);
    hook.push(scale.midis[idx]);
  }
  return hook;
}

function hookBeats(cfg) {
  switch (cfg.groove) {
    case 'ref-bounce': return [0, 0.5, 1.5, 2.5, 3];
    case 'ref-cloud': return [0, 1, 2.25, 3.25];
    case 'ref-hard': return [0, 2.75];
    case 'halftime': return [0, 2, 3.5];
    default: return [0, 0.75, 1.5, 2.5, 3.25];
  }
}

function hookDuration(cfg, rng) {
  if (cfg.groove === 'ref-cloud') return 0.55 + rng() * 0.35;
  if (cfg.groove === 'ref-bounce') return 0.22 + rng() * 0.12;
  if (cfg.groove === 'ref-hard') return 0.18 + rng() * 0.1;
  if (cfg.groove === 'trap' || cfg.groove === 'drill') return 0.28 + rng() * 0.15;
  return 0.6 + rng() * 0.4;
}

function writeHookLead(cfg, barStart, intensity, hookMidis, rng, pushNote) {
  const beats = hookBeats(cfg);
  hookMidis.forEach((m, i) => {
    if (rng() < cfg.leadSkip) return;
    const beat = beats[i % beats.length];
    const dur = hookDuration(cfg, rng);
    pushNote(cfg.lead, midiToName(m), barStart + beat, dur, (0.5 + rng() * 0.15) * intensity);
  });
}

function writeArpLead(cfg, barStart, intensity, voicing, rng, pushNote) {
  const seq = [...voicing.midis, ...voicing.midis.slice().reverse()];
  for (let s = 0; s < 16; s++) {
    if (rng() < 0.12) continue;
    const m = seq[s % seq.length] + (s % 4 === 0 ? 12 : 0);
    pushNote(cfg.lead, midiToName(m), barStart + s * 0.25, 0.22, (0.38 + (s % 4 === 0 ? 0.12 : 0)) * intensity);
  }
}

function writeStabLead(cfg, barStart, intensity, voicing, rng, pushNote) {
  const stabs = [0.5, 1.5, 2.5, 3.5].filter(() => rng() < 0.75);
  for (const beat of stabs) {
    const m = voicing.midis[Math.floor(rng() * voicing.midis.length)];
    pushNote(cfg.lead, midiToName(m + 12), barStart + beat, 0.18, 0.62 * intensity);
  }
}

function writeSparseLead(cfg, barStart, intensity, voicing, rng, pushNote) {
  if (rng() < cfg.leadSkip + 0.2) return;
  const m = voicing.midis[Math.floor(rng() * voicing.midis.length)] + 12;
  pushNote(cfg.lead, midiToName(m), barStart + (rng() < 0.5 ? 0 : 2), 2.5 + rng(), 0.35 * intensity);
}

function writeMelodicLead(cfg, section, barStart, intensity, scale, chordPcSet, motifs, rng, pushNote, melodyIdxRef) {
  const motif = motifs[section] || motifs.verse;
  const grid = motif.length;
  const step = grid === 16 ? 0.25 : 0.5;
  let melodyIdx = melodyIdxRef.idx;
  for (let s = 0; s < grid; s++) {
    if (motif[s] !== 1) continue;
    if (rng() < cfg.leadSkip) continue;
    const strong = s % 2 === 0;
    const stepSize = rng() < 0.4 ? 1 : (rng() < 0.5 ? 2 : 3);
    melodyIdx = Math.max(0, Math.min(scale.midis.length - 1, melodyIdx + (rng() < 0.5 ? stepSize : -stepSize)));
    if (strong || rng() < 0.5) melodyIdx = nearestChordTone(scale.midis, scale.midis[melodyIdx], chordPcSet);
    const m = scale.midis[melodyIdx];
    const dur = strong ? pick([0.75, 1, 1.5], rng) : pick([0.25, 0.5], rng);
    pushNote(cfg.lead, midiToName(m), barStart + s * step, dur, (strong ? 0.72 : 0.5) * intensity);
    if (cfg.doubleLeadOctave && strong && m - 12 >= 24 && rng() < 0.5) {
      pushNote(cfg.lead, midiToName(m - 12), barStart + s * step, dur, 0.35 * intensity);
    }
  }
  melodyIdxRef.idx = melodyIdx;
}

function applyArchetype(baseCfg, archetypeKey, rng) {
  const arch = PRODUCTION_ARCHETYPES[archetypeKey];
  if (!arch) return { ...baseCfg, production: 'default' };
  const cfg = { ...baseCfg, production: archetypeKey };
  for (const [k, v] of Object.entries(arch)) {
    if (v === null) { cfg[k] = null; continue; }
    if (k === 'bpm') { cfg.bpm = v; continue; }
    if (Array.isArray(v)) cfg[k] = pickField(v, rng);
    else cfg[k] = v;
  }
  return cfg;
}

function resolveProfile(p, rng) {
  let leadOct = p.leadOct + (rng() < 0.45 ? (rng() < 0.5 ? -1 : 1) : 0);
  if (rng() < 0.12) leadOct += rng() < 0.5 ? -1 : 1;
  leadOct = Math.max(3, Math.min(6, leadOct));
  return {
    mode: p.mode,
    bpm: p.bpm,
    drumKit: p.drumKit,
    lead: pickField(p.lead, rng),
    comp: pickField(p.comp, rng),
    bass: pickField(p.bass, rng),
    pad: pickField(p.pad, rng),
    groove: pickField(p.groove, rng),
    compStyle: pickField(p.compStyle, rng),
    bassStyle: pickField(p.bassStyle, rng),
    swing: (p.swing || 0) * (0.5 + rng() * 1.0),
    reverb: (p.reverb || 1.5) * (0.8 + rng() * 0.45),
    delay: (p.delay || 0) * (rng() < 0.35 ? 0 : 0.65 + rng() * 0.7),
    leadOct,
    density: Math.max(0.35, Math.min(0.78, p.density + (rng() - 0.5) * 0.35)),
    doubleLeadOctave: rng() < 0.22,
    melodySparse: rng() < 0.3,
    leadSkip: 0.08 + rng() * 0.2
  };
}

function resolveMode(profileMode, rng) {
  if (profileMode === 'either') return rng() < 0.5 ? 'major' : 'minor';
  return profileMode;
}

function buildScale(key, mode, centerOct) {
  let pcs = Scale.get(`${key} ${mode}`).notes;
  if (!pcs || !pcs.length) pcs = Scale.get(`${key} major`).notes;
  const midis = [];
  for (let oct = centerOct - 1; oct <= centerOct + 2; oct++) {
    for (const pc of pcs) {
      const m = Note.midi(pc + oct);
      if (m != null) midis.push(m);
    }
  }
  midis.sort((a, b) => a - b);
  return { pcs, midis };
}

function realizeChord(symbol, baseOct) {
  const ch = Chord.get(symbol);
  let pcs = ch.notes && ch.notes.length ? ch.notes : [ch.tonic || symbol];
  const midis = [];
  let prev = Note.midi((pcs[0] || 'C') + baseOct);
  if (prev == null) prev = Note.midi('C' + baseOct);
  midis.push(prev);
  for (let i = 1; i < pcs.length; i++) {
    let m = Note.midi(pcs[i] + baseOct);
    if (m == null) continue;
    while (m <= prev) m += 12;
    midis.push(m);
    prev = m;
  }
  return { midis, pcs, root: ch.tonic || pcs[0] || 'C' };
}

function pcOf(midi) {
  return ((midi % 12) + 12) % 12;
}

function nearestChordTone(scaleMidis, target, chordPcSet) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < scaleMidis.length; i++) {
    if (!chordPcSet.has(pcOf(scaleMidis[i]))) continue;
    const d = Math.abs(scaleMidis[i] - target);
    if (d < bestDist) { bestDist = d; bestIdx = i; }
  }
  return bestIdx;
}

function midiToName(m) {
  return Note.fromMidi(m);
}

function swingTime(t, swing) {
  if (!swing) return t;
  const frac = t - Math.floor(t);
  if (Math.abs(frac - 0.5) < 1e-6) return Math.floor(t) + 0.5 + swing * 0.5;
  return t;
}

function makeRhythm(rng, density, steps) {
  
  const pattern = [];
  for (let i = 0; i < steps; i++) {
    const strong = i % 2 === 0;
    const p = strong ? density + 0.15 : density - 0.1;
    pattern.push(rng() < p ? 1 : 0);
  }
  if (!pattern.some(Boolean)) pattern[0] = 1;
  return pattern;
}

function drumPattern(groove, barStart, intensity, rng) {
  const hits = [];
  const add = (drum, beat, vel) => hits.push({ drum, time: barStart + beat, vel });
  const maybe = (p, drum, beat, vel) => { if (rng() < p) add(drum, beat, vel); };

  switch (groove) {
    case 'rock':
      add('kick', 0, 1); add('kick', 2, 0.9);
      maybe(0.4 * intensity, 'kick', 2.5, 0.7);
      add('snare', 1, 0.95); add('snare', 3, 0.95);
      for (let s = 0; s < 8; s++) if (rng() < 0.85 * intensity) add('hihat', s * 0.5, s % 2 ? 0.45 : 0.6);
      maybe(0.15, 'tom', 3.5, 0.7);
      break;
    case 'four':
      for (let b = 0; b < 4; b++) add('kick', b, 0.95);
      add('snare', 1, 0.85); add('snare', 3, 0.85);
      for (let s = 0; s < 4; s++) add('hihat', s + 0.5, 0.5);
      maybe(0.5, 'openhat', 3.5, 0.5);
      break;
    case 'trap': {
      add('kick', 0, 1);
      maybe(0.7, 'kick', 0.75, 0.85);
      maybe(0.6, 'kick', 2.5, 0.85);
      maybe(0.4, 'kick', 3.25, 0.7);
      add('snare', 2, 0.9); 
      const sub = rng() < 0.5 ? 4 : 3; 
      for (let s = 0; s < 16; s++) {
        if (s % sub === 0 || rng() < 0.5 * intensity) add('hihat', s * 0.25, 0.35 + (s % 4 === 0 ? 0.2 : 0));
      }
      break;
    }
    case 'swing':
      maybe(0.7, 'kick', 0, 0.7);
      add('snare', 1, 0.5); add('snare', 3, 0.55); 
      
      for (let b = 0; b < 4; b++) { add('hihat', b, 0.45); if (rng() < 0.9) add('hihat', b + 0.66, 0.35); }
      add('hihat', 1, 0.55); add('hihat', 3, 0.55);
      break;
    case 'shuffle':
      add('kick', 0, 0.95); add('kick', 2, 0.85);
      add('snare', 1, 0.9); add('snare', 3, 0.9);
      for (let b = 0; b < 4; b++) { add('hihat', b, 0.5); add('hihat', b + 0.66, 0.4); }
      break;
    case 'funk':
      add('kick', 0, 1); maybe(0.8, 'kick', 0.75, 0.8); maybe(0.7, 'kick', 2.25, 0.8); maybe(0.5, 'kick', 3.5, 0.7);
      add('snare', 1, 0.95); add('snare', 3, 0.95);
      maybe(0.4, 'snare', 2.75, 0.4); 
      for (let s = 0; s < 16; s++) if (rng() < 0.75 * intensity) add('hihat', s * 0.25, s % 4 === 0 ? 0.55 : 0.35);
      break;
    case 'reggae': 
      add('kick', 2, 0.95); add('snare', 2, 0.9);
      for (let s = 0; s < 4; s++) add('hihat', s + 0.5, 0.45);
      maybe(0.5, 'hihat', 0, 0.3);
      break;
    case 'soul':
      add('kick', 0, 0.95); maybe(0.6, 'kick', 2.5, 0.7);
      add('snare', 1, 0.9); add('snare', 3, 0.9);
      for (let s = 0; s < 8; s++) add('hihat', s * 0.5, s % 2 ? 0.4 : 0.55);
      break;
    case 'country':
      add('kick', 0, 0.9); add('kick', 2, 0.85);
      add('snare', 1, 0.8); add('snare', 3, 0.8);
      for (let s = 0; s < 8; s++) add('hihat', s * 0.5, 0.4);
      break;
    case 'latin':
      add('kick', 0, 0.9); add('kick', 2.5, 0.8);
      add('snare', 1, 0.6); add('snare', 2.75, 0.55); add('snare', 3.5, 0.6);
      add('tom', 1.5, 0.5); add('tom', 3.25, 0.5);
      for (let s = 0; s < 8; s++) add('hihat', s * 0.5, 0.4);
      break;
    case 'modern': 
      add('kick', 0, 1); maybe(0.55, 'kick', 1.5, 0.7); add('kick', 2, 0.9); maybe(0.5, 'kick', 2.75, 0.7);
      add('snare', 1, 0.9); add('snare', 3, 0.95); 
      for (let s = 0; s < 16; s++) { if (s % 2 === 0 || rng() < 0.4 * intensity) add('hihat', s * 0.25, s % 4 === 0 ? 0.5 : 0.3); }
      maybe(0.4, 'openhat', 3.5, 0.45);
      break;
    case 'halftime': 
      add('kick', 0, 1); maybe(0.5, 'kick', 0.75, 0.7); maybe(0.4, 'kick', 2.5, 0.7);
      add('snare', 2, 0.92);
      for (let s = 0; s < 8; s++) { if (rng() < 0.5 + 0.2 * intensity) add('hihat', s * 0.5, s % 2 ? 0.28 : 0.42); }
      if (rng() < 0.5) for (let s = 0; s < 4; s++) add('hihat', 3 + s * 0.25, 0.3); 
      break;
    case 'lofi': 
      add('kick', 0, 0.9); maybe(0.6, 'kick', 2.5, 0.7); maybe(0.3, 'kick', 1.75, 0.5);
      add('snare', 1, 0.7); add('snare', 3, 0.72);
      maybe(0.3, 'snare', 3.5, 0.3); 
      for (let b = 0; b < 4; b++) { add('hihat', b, 0.36); if (rng() < 0.8) add('hihat', b + 0.66, 0.26); }
      break;
    case 'drill': 
      add('kick', 0, 1); maybe(0.9, 'kick', 1.5, 0.8); maybe(0.7, 'kick', 2.25, 0.75);
      add('snare', 2, 0.9);
      for (let s = 0; s < 16; s++) {
        if (s % 4 === 0 || (s % 2 === 1 && rng() < 0.45 * intensity)) {
          add('hihat', s * 0.25, s % 8 === 0 ? 0.45 : 0.28);
        }
      }
      break;
    case 'ref-bounce': { 
      add('kick', 0, 1);
      maybe(0.85, 'kick', 1.75, 0.82);
      maybe(0.75, 'kick', 2.5, 0.85);
      add('snare', 2, 0.96);
      for (let s = 0; s < 16; s++) {
        if (s % 2 === 0 || rng() < 0.62 * intensity) {
          add('hihat', s * 0.25, s % 4 === 0 ? 0.58 : 0.36);
        }
      }
      if (rng() < 0.8) {
        for (let s = 0; s < 4; s++) add('hihat', 3.25 + s * 0.125, 0.34 + s * 0.04);
      }
      break;
    }
    case 'ref-cloud': { 
      add('kick', 0, 0.94);
      maybe(0.5, 'kick', 2.5, 0.72);
      add('snare', 2, 0.86);
      for (let s = 0; s < 8; s++) {
        if (rng() < 0.52 + 0.18 * intensity) add('hihat', s * 0.5, s % 2 ? 0.24 : 0.36);
      }
      maybe(0.55, 'openhat', 3.5, 0.32);
      break;
    }
    case 'ref-hard': { 
      add('kick', 0, 1);
      maybe(0.92, 'kick', 0.5, 0.92);
      maybe(0.88, 'kick', 1.5, 0.88);
      maybe(0.82, 'kick', 2, 0.9);
      maybe(0.75, 'kick', 3, 0.85);
      add('snare', 2, 0.98);
      for (let s = 0; s < 16; s++) {
        if (rng() < 0.78 * intensity) add('hihat', s * 0.25, 0.38 + (s % 8 === 0 ? 0.14 : 0));
      }
      if (rng() < 0.88) {
        for (let s = 0; s < 8; s++) add('hihat', 3.5 + s * 0.125, 0.32 + s * 0.02);
      }
      break;
    }
    case 'folk':
    case 'ballad':
    default:
      add('kick', 0, 0.8); add('snare', 2, 0.7);
      for (let s = 0; s < 4; s++) maybe(0.6, 'hihat', s + 0.5, 0.35);
      break;
  }
  return hits;
}

function generateMusicScore(recordSeed, genreKey = 'Pop') {
  // Собирает JSON-скор (ноты, ударные, BPM) — один seed всегда даёт один и тот же трек.
  const rng = makeRng(`${recordSeed}-music`);
  const archetype = pickArchetype(genreKey, rng);
  let cfg = resolveProfile(getProfile(genreKey), rng);
  cfg = applyArchetype(cfg, archetype, rng);
  cfg = enforceGenreInstruments(cfg, genreKey, rng);

  const key = pick(KEYS, rng);
  const mode = cfg.mode === 'either' || !cfg.mode ? resolveMode(getProfile(genreKey).mode, rng) : cfg.mode;
  const bpm = randInt(cfg.bpm[0], cfg.bpm[1], rng);
  const swing = cfg.swing || 0;

  
  
  const BARS_PER_SECTION = 4;
  const barSeconds = (60 / bpm) * 4;
  const targetSeconds = 35 + rng() * 145; 
  let neededBars = Math.round(targetSeconds / barSeconds);
  let maxBarCap = 96;
  if (['ru-trap', 'drill-dark', 'dark-pop'].includes(cfg.production)) maxBarCap = 56;
  if (REFERENCE_ARCHETYPES.includes(cfg.production)) maxBarCap = 48;
  if (cfg.production === 'ambient-minimal') maxBarCap = 44;
  if (cfg.production === 'orchestral') maxBarCap = 80;
  neededBars = Math.max(12, Math.min(maxBarCap, Math.round(neededBars / BARS_PER_SECTION) * BARS_PER_SECTION));

  const structure = [];
  if (rng() < 0.55) structure.push('intro');
  structure.push('verse', 'chorus');
  const blocks = [
    ['verse', 'chorus'],
    ['verse', 'bridge', 'chorus'],
    ['verse', 'verse', 'chorus'],
    ['bridge', 'chorus'],
    ['verse', 'chorus', 'chorus'],
    ['bridge', 'verse', 'chorus']
  ];
  while (structure.length * BARS_PER_SECTION < neededBars) {
    structure.push(...pick(blocks, rng));
  }
  if (rng() < 0.5) structure.push('outro');
  
  const maxSections = Math.max(3, Math.round(180 / (barSeconds * BARS_PER_SECTION)));
  if (structure.length > maxSections) structure.length = maxSections;
  const totalBars = structure.length * BARS_PER_SECTION;

  
  const progPool = progressionPool(cfg, mode, rng);
  const verseProg = pick(progPool, rng);
  const chorusProg = pick(progPool, rng);
  const bridgeProg = pick(progPool, rng);

  const scale = buildScale(key, mode, cfg.leadOct);

  
  let hookMidis = null;
  if (cfg.melodyMode === 'hook') {
    const sym = Progression.fromRomanNumerals(key, verseProg)[0] || key;
    const v0 = realizeChord(sym, cfg.leadOct - 1);
    hookMidis = buildHook(
      scale,
      new Set(v0.midis.map(pcOf)),
      rng,
      cfg.hookLen || (2 + Math.floor(rng() * 3))
    );
  }

  const melodyIdxRef = {
    idx: nearestChordTone(scale.midis, Note.midi(key + cfg.leadOct) || 72, new Set([pcOf(Note.midi(key + '4'))]))
  };

  
  const trackNotes = {}; 
  const pushNote = (inst, note, time, dur, vel) => {
    if (!note) return;
    (trackNotes[inst] || (trackNotes[inst] = [])).push({
      note, time: swingTime(time, swing), dur, vel: Math.max(0.05, Math.min(1, vel))
    });
  };

  const drumHits = [];

  
  const motifs = cfg.melodyMode === 'melodic' || !cfg.melodyMode ? {
    intro: makeRhythm(rng, cfg.density * (0.45 + rng() * 0.3), 8),
    verse: makeRhythm(rng, cfg.density * (0.85 + rng() * 0.2), 8),
    chorus: makeRhythm(rng, Math.min(0.9, cfg.density + 0.1 + rng() * 0.15), 8),
    bridge: makeRhythm(rng, cfg.density * (0.7 + rng() * 0.35), rng() < 0.4 ? 16 : 8)
  } : { verse: [], chorus: [], intro: [], bridge: [] };

  let bar = 0;

  for (const section of structure) {
    const intensity = section === 'chorus' ? 1.15 : section === 'intro' ? 0.55 : section === 'bridge' ? 0.9 : 0.85;
    const numerals = section === 'chorus' ? chorusProg : section === 'bridge' ? bridgeProg : verseProg;
    const chordSymbols = Progression.fromRomanNumerals(key, numerals);
    let playLead = section !== 'intro' || rng() < 0.4;
    if (cfg.beatOnlyIntro && section === 'intro') playLead = false;
    if (cfg.leadOnlyInChorus && section !== 'chorus' && rng() < 0.82) playLead = false;

    for (let c = 0; c < BARS_PER_SECTION; c++) {
      const barStart = bar * 4;
      const symbol = chordSymbols[c % chordSymbols.length] || key;
      const voicing = realizeChord(symbol, cfg.leadOct - 1);
      const chordPcSet = new Set(voicing.midis.map(pcOf));
      const rootMidi = Note.midi((voicing.root || key) + '2') || 36;

      
      addComp(cfg, symbol, voicing, barStart, intensity, rng, pushNote);

      
      const padRoll = cfg.padChance != null ? cfg.padChance : 0.72;
      if (cfg.pad && cfg.pad !== cfg.lead && intensity > 0.55 && rng() < padRoll) {
        const padCount = rng() < 0.5 ? 2 : 3;
        for (const m of voicing.midis.slice(0, padCount)) {
          pushNote(cfg.pad, midiToName(m + 12), barStart, 2.5 + rng() * 1.5, (0.1 + rng() * 0.08) * intensity);
        }
      }

      
      addBass(cfg, voicing, rootMidi, barStart, intensity, rng, pushNote);

      
      if (cfg.drumKit !== 'none') {
        for (const h of drumPattern(cfg.groove, barStart, intensity, rng)) drumHits.push(h);
      }

      
      if (playLead && cfg.lead) {
        const mm = cfg.melodyMode || 'melodic';
        if (mm === 'hook' && hookMidis) writeHookLead(cfg, barStart, intensity, hookMidis, rng, pushNote);
        else if (mm === 'arp') writeArpLead(cfg, barStart, intensity, voicing, rng, pushNote);
        else if (mm === 'stab') writeStabLead(cfg, barStart, intensity, voicing, rng, pushNote);
        else if (mm === 'sparse') writeSparseLead(cfg, barStart, intensity, voicing, rng, pushNote);
        else writeMelodicLead(cfg, section, barStart, intensity, scale, chordPcSet, motifs, rng, pushNote, melodyIdxRef);
      }

      bar++;
    }
  }

  
  const roleOf = (inst) => {
    if (inst === cfg.lead) return 'lead';
    if (inst === cfg.comp) return 'comp';
    if (inst === cfg.pad) return 'pad';
    return 'other';
  };
  const volOf = (role) => {
    const prod = cfg.production;
    if (prod === 'ru-trap' || prod === 'drill-dark') {
      return { lead: -4, comp: -12, pad: -16, bass: -2, other: -9 }[role] || -9;
    }
    if (prod === 'ref-bounce') {
      return { lead: -3, comp: -11, pad: -14, bass: -1, other: -9 }[role] || -9;
    }
    if (prod === 'ref-cloud') {
      return { lead: -5, comp: -13, pad: -11, bass: -2, other: -9 }[role] || -9;
    }
    if (prod === 'ref-hard') {
      return { lead: -7, comp: -14, pad: -16, bass: 0, other: -9 }[role] || -9;
    }
    if (prod === 'electro-club' || prod === 'synthwave') {
      return { lead: -5, comp: -8, pad: -14, bass: -6, other: -9 }[role] || -9;
    }
    if (prod === 'ambient-minimal' || prod === 'dark-pop') {
      return { lead: -8, comp: -12, pad: -12, bass: -4, other: -9 }[role] || -9;
    }
    return { lead: -6.5, comp: -10, pad: -17, bass: -7, other: -9 }[role] || -9;
  };

  const tracks = Object.keys(trackNotes).map((inst) => {
    const role = roleOf(inst);
    return { instrument: inst, role, volume: volOf(role), notes: trackNotes[inst] };
  });

  
  const bassInst = cfg.bass;
  const bassTrack = tracks.find((t) => t.instrument === bassInst && t.role === 'other');
  if (bassTrack) { bassTrack.role = 'bass'; bassTrack.volume = volOf('bass'); }

  return {
    bpm,
    key,
    mode,
    genreKey,
    production: cfg.production,
    totalBars,
    swing,
    fx: { reverb: cfg.reverb, delay: cfg.delay, delayTime: '8n' },
    tracks,
    drums: { kit: cfg.drumKit, volume: -6, hits: drumHits }
  };
}

function addComp(cfg, symbol, voicing, barStart, intensity, rng, pushNote) {
  if (!cfg.comp) return;
  const inst = cfg.comp;
  const midis = voicing.midis;
  const names = midis.map(midiToName);
  const vel = 0.5 * intensity;

  switch (cfg.compStyle) {
    case 'power': {
      const root = midis[0];
      const fifth = root + 7;
      const stride = rng() < 0.4 ? 1 : 2;
      for (let s = 0; s < 8; s += stride) {
        if (rng() < 0.18) continue;
        pushNote(inst, midiToName(root), barStart + s * 0.5, 0.45, 0.55 * intensity);
        pushNote(inst, midiToName(fifth), barStart + s * 0.5, 0.45, 0.48 * intensity);
      }
      break;
    }
    case 'arp': {
      const seq = [...midis, ...midis.slice(0, -1).reverse()];
      for (let s = 0; s < 8; s++) {
        const n = seq[s % seq.length];
        pushNote(inst, midiToName(n), barStart + s * 0.5, 0.5, 0.45 * intensity);
      }
      break;
    }
    case 'offbeat': 
      for (const beat of [0.5, 1.5, 2.5, 3.5]) {
        for (const n of names) pushNote(inst, n, barStart + beat, 0.25, 0.5 * intensity);
      }
      break;
    case 'comp': { 
      const stabs = [0, 1.5, 2.66, 3.5].filter(() => rng() < 0.8);
      for (const beat of stabs) {
        for (const n of names) pushNote(inst, n, barStart + beat, 0.5, 0.5 * intensity);
      }
      break;
    }
    case 'fingerpick': {
      
      pushNote(inst, names[0], barStart, 0.5, 0.55 * intensity);
      const ups = names.slice(1);
      const order = [0, 1, 0, 2, 1, 0];
      for (let s = 0; s < 6; s++) {
        const n = ups[order[s] % ups.length] || names[0];
        pushNote(inst, n, barStart + 0.5 + s * 0.5, 0.5, 0.4 * intensity);
      }
      break;
    }
    case 'block':
    default:
      for (const n of names) pushNote(inst, n, barStart, 4, vel);
      if (rng() < 0.4) for (const n of names) pushNote(inst, n, barStart + 2, 2, vel * 0.9);
      break;
  }
}

function addBass(cfg, voicing, rootMidi, barStart, intensity, rng, pushNote) {
  if (!cfg.bass) return;
  const inst = cfg.bass;
  const root = rootMidi;
  const fifth = root + 7;
  const octave = root + 12;
  const vel = 0.75 * intensity;
  const isSub = inst === '808';

  switch (cfg.bassStyle) {
    case 'eighths':
      for (let s = 0; s < 8; s++) {
        if (rng() < 0.1) continue;
        const n = s % 4 === 3 && rng() < 0.4 ? fifth : root;
        pushNote(inst, midiToName(n), barStart + s * 0.5, 0.5, vel);
      }
      break;
    case 'octave': 
      for (let s = 0; s < 8; s++) {
        pushNote(inst, midiToName(s % 2 === 0 ? root : octave), barStart + s * 0.5, 0.5, vel);
      }
      break;
    case 'walking': {
      const steps = [root, root + 4, fifth, root + 9];
      for (let b = 0; b < 4; b++) pushNote(inst, midiToName(steps[b % steps.length]), barStart + b, 1, vel);
      break;
    }
    case 'funk':
      pushNote(inst, midiToName(root), barStart, 0.5, vel);
      pushNote(inst, midiToName(root), barStart + 0.75, 0.25, vel * 0.9);
      pushNote(inst, midiToName(octave), barStart + 1.5, 0.25, vel * 0.8);
      pushNote(inst, midiToName(fifth), barStart + 2.25, 0.25, vel * 0.8);
      pushNote(inst, midiToName(root), barStart + 3, 0.5, vel);
      pushNote(inst, midiToName(root), barStart + 3.5, 0.5, vel * 0.7);
      break;
    case 'syncopated':
      pushNote(inst, midiToName(root), barStart, isSub ? 1.5 : 0.75, vel);
      pushNote(inst, midiToName(root), barStart + 1.5, 0.5, vel * 0.9);
      pushNote(inst, midiToName(fifth), barStart + 2.5, 0.5, vel * 0.85);
      pushNote(inst, midiToName(root), barStart + 3.5, 0.5, vel * 0.8);
      break;
    case 'root':
    default:
      pushNote(inst, midiToName(root), barStart, isSub ? 4 : 2, vel);
      if (!isSub && rng() < 0.5) pushNote(inst, midiToName(root), barStart + 2, 2, vel * 0.9);
      break;
  }
}

module.exports = { generateMusicScore };
