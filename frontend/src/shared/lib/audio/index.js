import * as Tone from 'tone';

try {
  Tone.setContext(new Tone.Context({ latencyHint: 'playback', lookAhead: 0.3 }));
} catch (e) { }

const NBRO = 'https://nbrosowsky.github.io/tonejs-instruments/samples/';
const SALAMANDER = 'https://tonejs.github.io/audio/salamander/';
const DRUM_KIT = 'https://tonejs.github.io/audio/drum-samples/acoustic-kit/';

const SAMPLE_MAPS = {
  piano: {
    baseUrl: SALAMANDER,
    urls: {
      A1: 'A1.mp3', C2: 'C2.mp3', 'D#2': 'Ds2.mp3', 'F#2': 'Fs2.mp3', A2: 'A2.mp3',
      C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3', A3: 'A3.mp3',
      C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3', A4: 'A4.mp3',
      C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3', A5: 'A5.mp3', C6: 'C6.mp3'
    }
  },
  'guitar-acoustic': {
    baseUrl: NBRO + 'guitar-acoustic/',
    urls: { E2: 'E2.mp3', A2: 'A2.mp3', C3: 'C3.mp3', E3: 'E3.mp3', A3: 'A3.mp3', C4: 'C4.mp3', E4: 'E4.mp3', A4: 'A4.mp3', C5: 'C5.mp3' }
  },
  'guitar-nylon': {
    baseUrl: NBRO + 'guitar-nylon/',
    urls: { E2: 'E2.mp3', A2: 'A2.mp3', 'C#3': 'Cs3.mp3', E3: 'E3.mp3', A3: 'A3.mp3', 'C#4': 'Cs4.mp3', E4: 'E4.mp3', A4: 'A4.mp3', E5: 'E5.mp3' }
  },
  'guitar-electric': {
    baseUrl: NBRO + 'guitar-electric/',
    urls: { E2: 'E2.mp3', A2: 'A2.mp3', C3: 'C3.mp3', A3: 'A3.mp3', C4: 'C4.mp3', A4: 'A4.mp3', C5: 'C5.mp3', C6: 'C6.mp3' }
  },
  'bass-electric': {
    baseUrl: NBRO + 'bass-electric/',
    urls: { E1: 'E1.mp3', G1: 'G1.mp3', 'A#1': 'As1.mp3', 'C#2': 'Cs2.mp3', E2: 'E2.mp3', G2: 'G2.mp3', 'C#3': 'Cs3.mp3', E3: 'E3.mp3' }
  },
  cello: {
    baseUrl: NBRO + 'cello/',
    urls: { C2: 'C2.mp3', E2: 'E2.mp3', G2: 'G2.mp3', C3: 'C3.mp3', E3: 'E3.mp3', G3: 'G3.mp3', C4: 'C4.mp3', E4: 'E4.mp3' }
  },
  violin: {
    baseUrl: NBRO + 'violin/',
    urls: { C4: 'C4.mp3', E4: 'E4.mp3', G4: 'G4.mp3', A4: 'A4.mp3', C5: 'C5.mp3', E5: 'E5.mp3', G5: 'G5.mp3', A5: 'A5.mp3', C6: 'C6.mp3' }
  },
  flute: {
    baseUrl: NBRO + 'flute/',
    urls: { C4: 'C4.mp3', E4: 'E4.mp3', A4: 'A4.mp3', C5: 'C5.mp3', E5: 'E5.mp3', A5: 'A5.mp3', C6: 'C6.mp3' }
  },
  saxophone: {
    baseUrl: NBRO + 'saxophone/',
    urls: { E3: 'E3.mp3', G3: 'G3.mp3', B3: 'B3.mp3', D4: 'D4.mp3', F4: 'F4.mp3', A4: 'A4.mp3', C5: 'C5.mp3', E5: 'E5.mp3' }
  },
  trumpet: {
    baseUrl: NBRO + 'trumpet/',
    urls: { F3: 'F3.mp3', A3: 'A3.mp3', C4: 'C4.mp3', 'D#4': 'Ds4.mp3', G4: 'G4.mp3', 'A#4': 'As4.mp3', D5: 'D5.mp3', C6: 'C6.mp3' }
  },
  organ: {
    baseUrl: NBRO + 'organ/',
    urls: { C2: 'C2.mp3', A2: 'A2.mp3', C3: 'C3.mp3', 'F#3': 'Fs3.mp3', A3: 'A3.mp3', C4: 'C4.mp3', 'F#4': 'Fs4.mp3', A4: 'A4.mp3', C5: 'C5.mp3' }
  },
  harp: {
    baseUrl: NBRO + 'harp/',
    urls: { A2: 'A2.mp3', E3: 'E3.mp3', G3: 'G3.mp3', A4: 'A4.mp3', C5: 'C5.mp3', E5: 'E5.mp3', G5: 'G5.mp3' }
  },
  harmonium: {
    baseUrl: NBRO + 'harmonium/',
    urls: { C2: 'C2.mp3', 'C#3': 'Cs3.mp3', D3: 'D3.mp3', 'D#3': 'Ds3.mp3', C3: 'C3.mp3', C4: 'C4.mp3', D4: 'D4.mp3', C5: 'C5.mp3' }
  },
  xylophone: {
    baseUrl: NBRO + 'xylophone/',
    urls: { G4: 'G4.mp3', C5: 'C5.mp3', G5: 'G5.mp3', C6: 'C6.mp3', G6: 'G6.mp3', C7: 'C7.mp3' }
  },
  clarinet: {
    baseUrl: NBRO + 'clarinet/',
    urls: { D3: 'D3.mp3', F3: 'F3.mp3', 'A#3': 'As3.mp3', D4: 'D4.mp3', F4: 'F4.mp3', 'A#4': 'As4.mp3', D5: 'D5.mp3', F5: 'F5.mp3' }
  },
  contrabass: {
    baseUrl: NBRO + 'contrabass/',
    urls: { G1: 'G1.mp3', 'A#1': 'As1.mp3', C2: 'C2.mp3', D2: 'D2.mp3', E2: 'E2.mp3', 'G#2': 'Gs2.mp3', A2: 'A2.mp3', 'C#3': 'Cs3.mp3', E3: 'E3.mp3' }
  },
  trombone: {
    baseUrl: NBRO + 'trombone/',
    urls: { 'C#2': 'Cs2.mp3', F2: 'F2.mp3', 'G#2': 'Gs2.mp3', C3: 'C3.mp3', D3: 'D3.mp3', F3: 'F3.mp3', C4: 'C4.mp3', D4: 'D4.mp3', F4: 'F4.mp3' }
  },
  'french-horn': {
    baseUrl: NBRO + 'french-horn/',
    urls: { A1: 'A1.mp3', C2: 'C2.mp3', 'D#2': 'Ds2.mp3', G2: 'G2.mp3', D3: 'D3.mp3', F3: 'F3.mp3', A3: 'A3.mp3', C4: 'C4.mp3', D5: 'D5.mp3' }
  }
};

const DRUM_MAP = { C1: 'kick.mp3', D1: 'snare.mp3', E1: 'hihat.mp3', G1: 'tom1.mp3' };
const DRUM_NOTE = { kick: 'C1', snare: 'D1', hihat: 'E1', openhat: 'E1', tom: 'G1' };

const instrumentCache = {};
let drumCache = null;
let trapSynthDrumCache = null;
let subBass = null;
let fxNodes = [];
let endTimer = null;
let endTransportId = null;
// Счётчик запусков: отменяет устаревшие асинк цепочки playMusic при быстром переключении треков.
let playToken = 0;
let endFiredForToken = -1;
let currentDuration = 0;
let paused = false;
let currentOnStop = null;

const SYNTH_DEFS = {
  'synth-saw': () => {
    const s = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 18 },
      envelope: { attack: 0.03, decay: 0.2, sustain: 0.45, release: 0.5 }
    });
    s.maxPolyphony = 6; return s;
  },
  'synth-pluck': () => {
    const s = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 1, modulationIndex: 2.2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.005, decay: 0.32, sustain: 0.05, release: 0.5 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.006, decay: 0.25, sustain: 0, release: 0.3 }
    });
    s.maxPolyphony = 6; return s;
  },
  'synth-keys': () => {
    const s = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 1, modulationIndex: 2.5,
      envelope: { attack: 0.01, decay: 0.4, sustain: 0.4, release: 0.6 }
    });
    s.maxPolyphony = 6; return s;
  },
  'synth-pad': () => {
    const s = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 1.2 }
    });
    s.maxPolyphony = 6; return s;
  },
  'synth-bass': () => new Tone.MonoSynth({
    oscillator: { type: 'triangle' },
    filter: { Q: 1, type: 'lowpass' },
    envelope: { attack: 0.015, decay: 0.2, sustain: 0.7, release: 0.3 },
    filterEnvelope: { attack: 0.015, decay: 0.2, sustain: 0.5, baseFrequency: 90, octaves: 1.8 }
  })
};

function getTransport() {
  return Tone.getTransport ? Tone.getTransport() : Tone.Transport;
}

function getInstrument(key) {
  if (instrumentCache[key]) return instrumentCache[key];
  let inst;
  if (SYNTH_DEFS[key]) {
    inst = SYNTH_DEFS[key]();
  } else {
    const cfg = SAMPLE_MAPS[key] || SAMPLE_MAPS.piano;
    inst = new Tone.Sampler({ urls: cfg.urls, baseUrl: cfg.baseUrl, release: 0.7 });
  }
  instrumentCache[key] = inst;
  return inst;
}

function getDrums(kit = 'acoustic') {
  if (kit === 'trap-synth') {
    if (!trapSynthDrumCache) trapSynthDrumCache = createTrapSynthDrums();
    return trapSynthDrumCache;
  }
  if (drumCache) return drumCache;
  drumCache = new Tone.Sampler({ urls: DRUM_MAP, baseUrl: DRUM_KIT });
  return drumCache;
}

function createTrapSynthDrums() {
  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.07,
    octaves: 5,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.001, decay: 0.38, sustain: 0.01, release: 0.28 }
  });
  const snare = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.14, sustain: 0, release: 0.05 }
  });
  const hihat = new Tone.MetalSynth({
    frequency: 300,
    envelope: { attack: 0.001, decay: 0.04, release: 0.01 },
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 4000,
    octaves: 1.2
  });
  const openhat = new Tone.MetalSynth({
    frequency: 250,
    envelope: { attack: 0.001, decay: 0.24, release: 0.08 },
    harmonicity: 4.5,
    modulationIndex: 28,
    resonance: 3200,
    octaves: 1
  });
  const bus = new Tone.Gain(1);
  kick.connect(bus);
  snare.connect(bus);
  hihat.connect(bus);
  openhat.connect(bus);

  return {
    _nodes: [kick, snare, hihat, openhat, bus],
    volume: {
      get value() { return Tone.gainToDb(bus.gain.value); },
      set value(v) { bus.gain.value = Tone.dbToGain(v); }
    },
    connect(dest) { bus.connect(dest); },
    disconnect() { try { bus.disconnect(); } catch (e) { } },
    triggerAttackRelease(note, dur, time, vel) {
      const v = Math.max(0.05, Math.min(1, vel));
      if (note === 'C1') kick.triggerAttackRelease('C0', dur, time, v);
      else if (note === 'D1') snare.triggerAttackRelease(dur, time, v * 0.88);
      else if (note === 'E1') {
        if (dur > 0.15) openhat.triggerAttackRelease('C6', dur, time, v * 0.5);
        else hihat.triggerAttackRelease('C6', Math.max(0.03, dur), time, v * 0.42);
      } else if (note === 'G1') {
        kick.triggerAttackRelease('G0', dur, time, v * 0.72);
      }
    },
    releaseAll() { }
  };
}

function getSubBass(production) {
  const heavy = production === 'ref-hard';
  const key = heavy ? 'heavy' : 'default';
  if (subBass && subBass._key === key) return subBass;
  subBass = new Tone.MembraneSynth({
    pitchDecay: heavy ? 0.09 : 0.05,
    octaves: heavy ? 4.5 : 3,
    oscillator: { type: 'sine' },
    envelope: {
      attack: 0.01,
      decay: heavy ? 0.65 : 0.5,
      sustain: heavy ? 0.35 : 0.25,
      release: heavy ? 1.0 : 0.8
    }
  });
  subBass._key = key;
  return subBass;
}

function createFreshInstrument(key) {
  if (SYNTH_DEFS[key]) return SYNTH_DEFS[key]();
  const cfg = SAMPLE_MAPS[key] || SAMPLE_MAPS.piano;
  return new Tone.Sampler({ urls: cfg.urls, baseUrl: cfg.baseUrl, release: 0.7 });
}

function createFreshDrums(kit = 'acoustic') {
  if (kit === 'trap-synth') return createTrapSynthDrums();
  return new Tone.Sampler({ urls: DRUM_MAP, baseUrl: DRUM_KIT });
}

function createFreshSubBass(production) {
  const heavy = production === 'ref-hard';
  return new Tone.MembraneSynth({
    pitchDecay: heavy ? 0.09 : 0.05,
    octaves: heavy ? 4.5 : 3,
    oscillator: { type: 'sine' },
    envelope: {
      attack: 0.01,
      decay: heavy ? 0.65 : 0.5,
      sustain: heavy ? 0.35 : 0.25,
      release: heavy ? 1.0 : 0.8
    }
  });
}

function buildScoreFxChain(score, destination) {
  const master = new Tone.Filter({ type: 'lowpass', frequency: 8200, Q: 0.35 });
  const glue = new Tone.Compressor({ threshold: -20, ratio: 3, attack: 0.015, release: 0.25 });
  const trim = new Tone.Gain(0.55);
  const limiter = new Tone.Limiter(-2);
  master.connect(glue);
  glue.connect(trim);
  trim.connect(limiter);
  limiter.connect(destination);

  const decay = score.fx?.reverb || 1.6;
  const roomSize = Math.max(0.35, Math.min(0.75, 0.4 + (decay - 1) * 0.1));
  const reverb = new Tone.Freeverb({ roomSize, dampening: 3000 });
  reverb.wet.value = 0.16;
  reverb.connect(master);

  const delayWet = score.fx?.delay || 0;
  let fxIn = reverb;
  const nodes = [reverb, master, glue, trim, limiter];
  if (delayWet > 0.05) {
    const delay = new Tone.FeedbackDelay(score.fx?.delayTime || '8n', 0.22);
    delay.wet.value = Math.min(0.2, delayWet);
    delay.connect(reverb);
    fxIn = delay;
    nodes.unshift(delay);
  }
  return { fxIn, master, nodes };
}

function collectScoreParts(score, fresh = false) {
  const melodicKeys = [...new Set(score.tracks.map((t) => t.instrument).filter((i) => i && i !== '808'))];
  const has808 = score.tracks.some((t) => t.instrument === '808');
  const drumKit = score.drums?.kit || 'acoustic';
  const needDrums = score.drums && score.drums.kit !== 'none' && score.drums.hits?.length > 0;

  const instMap = {};
  for (const key of melodicKeys) {
    instMap[key] = fresh ? createFreshInstrument(key) : getInstrument(key);
  }
  const drums = needDrums ? (fresh ? createFreshDrums(drumKit) : getDrums(drumKit)) : null;
  const sub = has808 ? (fresh ? createFreshSubBass(score.production) : getSubBass(score.production)) : null;

  const volForInstrument = {};
  for (const t of score.tracks) {
    if (t.instrument === '808') continue;
    if (volForInstrument[t.instrument] == null || t.volume > volForInstrument[t.instrument]) {
      volForInstrument[t.instrument] = t.volume;
    }
  }

  return { melodicKeys, instMap, drums, sub, volForInstrument, needDrums, has808 };
}

function wireScoreInstruments(score, fxIn, master, parts) {
  const { melodicKeys, instMap, drums, sub, volForInstrument } = parts;
  for (const key of melodicKeys) {
    const s = instMap[key];
    try { s.disconnect(); } catch (e) { }
    s.connect(fxIn);
    s.volume.value = volForInstrument[key] ?? -8;
  }
  if (sub) {
    try { sub.disconnect(); } catch (e) { }
    sub.connect(master);
    sub.volume.value = -4;
  }
  if (drums) {
    try { drums.disconnect(); } catch (e) { }
    drums.connect(fxIn);
    drums.volume.value = score.drums.volume ?? -8;
  }
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms))
  ]);
}

function positionNow() {
  if (paused) return getTransport().seconds;
  try { return getTransport().seconds; } catch (e) { return 0; }
}

let masterVolume = 0.75;

export function setVolume(linear) {
  masterVolume = Math.max(0, Math.min(1, linear));
  try {
    Tone.getDestination().volume.rampTo(Tone.gainToDb(masterVolume), 0.05);
  } catch (e) { }
}

export function getVolume() {
  return masterVolume;
}

try {
  Tone.getDestination().volume.value = Tone.gainToDb(masterVolume);
} catch (e) { }

function clearEndSchedule() {
  if (endTimer) { clearTimeout(endTimer); endTimer = null; }
  if (endTransportId != null) {
    try { getTransport().clear(endTransportId); } catch (e) { }
    endTransportId = null;
  }
}

function computeScoreDuration(score, beatSec) {
  let maxBeat = 0;
  for (const track of score.tracks || []) {
    for (const n of track.notes || []) {
      maxBeat = Math.max(maxBeat, n.time + (n.dur || 0));
    }
  }
  if (score.drums?.hits) {
    for (const h of score.drums.hits) {
      maxBeat = Math.max(maxBeat, h.time + 0.25);
    }
  }
  const fromBars = (score.totalBars || 16) * 4;
  return Math.max(maxBeat, fromBars) * beatSec;
}

function haltPlayback(disposeFx = true) {
  clearEndSchedule();
  try {
    const transport = getTransport();
    transport.stop();
    transport.cancel();
    transport.position = 0;
  } catch (e) { }
  Object.values(instrumentCache).forEach((s) => { try { s.releaseAll(); } catch (e) { } });
  if (subBass) { try { subBass.triggerRelease(); } catch (e) { } }
  if (disposeFx) {
    fxNodes.forEach((n) => { try { n.dispose(); } catch (e) { } });
    fxNodes = [];
  }
  currentDuration = 0;
  paused = false;
}

// Вызывается по окончании трека и игнорирует колбэки от отменённых запусков playMusic.
function fireTrackEnd(tok) {
  if (tok !== playToken) return;
  if (endFiredForToken === tok) return;
  endFiredForToken = tok;

  const cb = currentOnStop;
  currentOnStop = null;
  haltPlayback(true);

  if (cb) {
    try { cb(); } catch (e) { console.error('Track end callback failed:', e); }
  } else {
    playToken++;
  }
}

function scheduleScoreNotes(transport, ctx) {
  const { score, beatSec, instMap, drums, sub } = ctx;
  for (const track of score.tracks) {
    const inst = track.instrument === '808' ? sub : instMap[track.instrument];
    if (!inst) continue;
    for (const n of track.notes) {
      const when = n.time * beatSec;
      const dur = Math.max(0.06, n.dur * beatSec * 0.95);
      transport.schedule((time) => {
        try { inst.triggerAttackRelease(n.note, dur, time, n.vel); } catch (e) { }
      }, when);
    }
  }
  if (drums && score.drums?.hits?.length) {
    for (const h of score.drums.hits) {
      const when = h.time * beatSec;
      const note = DRUM_NOTE[h.drum] || 'C1';
      const dur = h.drum === 'openhat' ? 0.35 : h.drum === 'hihat' ? 0.06 : 0.25;
      transport.schedule((time) => {
        try { drums.triggerAttackRelease(note, dur, time, h.vel); } catch (e) { }
      }, when);
    }
  }
}

function scheduleEnd() {
  clearEndSchedule();
  const transport = getTransport();
  const tok = playToken;
  const endSec = currentDuration + 0.3;

  endTransportId = transport.scheduleOnce(() => {
    endTransportId = null;
    setTimeout(() => fireTrackEnd(tok), 0);
  }, endSec);

  const remainingMs = Math.max(500, (endSec - positionNow()) * 1000 + 500);
  endTimer = setTimeout(() => fireTrackEnd(tok), remainingMs);
}

export async function playMusic(score, onStop) {
  clearEndSchedule();
  const token = ++playToken;
  endFiredForToken = -1;
  currentOnStop = onStop;

  haltPlayback(true);

  await Tone.start();

  if (token !== playToken) { currentOnStop = null; return false; }
  if (!score || !Array.isArray(score.tracks) || !score.tracks.length) {
    currentOnStop = null;
    return false;
  }

  const bpm = score.bpm || 100;
  const beatSec = 60 / bpm;
  const transport = getTransport();
  transport.bpm.value = bpm;

  const { fxIn, master, nodes } = buildScoreFxChain(score, Tone.getDestination());
  fxNodes = nodes;

  const parts = collectScoreParts(score, false);
  const { instMap, drums, sub } = parts;

  try {
    await withTimeout(Tone.loaded(), 20000, 'Sample loading');
  } catch (e) {
    console.error('Samples failed to load:', e);
    currentOnStop = null;
    haltPlayback(true);
    return false;
  }
  if (token !== playToken) { currentOnStop = null; return false; }

  wireScoreInstruments(score, fxIn, master, parts);

  scheduleScoreNotes(transport, { score, beatSec, instMap, drums, sub });

  currentDuration = computeScoreDuration(score, beatSec);
  paused = false;
  transport.position = 0;
  transport.start();
  scheduleEnd();
  return true;
}

export function pauseMusic() {
  if (paused) return;
  try { getTransport().pause(); paused = true; } catch (e) { }
  clearEndSchedule();
}

export function resumeMusic() {
  if (!paused) return;
  try { getTransport().start(); paused = false; scheduleEnd(); } catch (e) { }
}

export function seekMusic(seconds) {
  try {
    const tr = getTransport();
    tr.seconds = Math.max(0, Math.min(seconds, currentDuration || seconds));
    if (!paused) scheduleEnd();
  } catch (e) { }
}

export function getDuration() { return currentDuration; }
export function getPosition() {
  const p = positionNow();
  if (currentDuration > 0) return Math.min(p, currentDuration);
  return p;
}
export function isPaused() { return paused; }

export function stopMusic() {
  playToken++;
  endFiredForToken = -1;
  paused = false;
  currentDuration = 0;
  currentOnStop = null;
  clearEndSchedule();

  const transport = getTransport();
  try { transport.stop(); transport.cancel(); transport.position = 0; } catch (e) { }

  Object.values(instrumentCache).forEach((s) => { try { s.releaseAll(); } catch (e) { } });
  if (subBass) { try { subBass.triggerRelease(); } catch (e) { } }

  fxNodes.forEach((n) => { try { n.dispose(); } catch (e) { } });
  fxNodes = [];
}

function floatTo16BitPCM(float32Array) {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

async function encodeAudioBufferToMp3(audioBuffer) {
  const lamejs = (await import('@breezystack/lamejs')).default;
  const channels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const mp3encoder = new lamejs.Mp3Encoder(channels, sampleRate, 128);
  const left = floatTo16BitPCM(audioBuffer.getChannelData(0));
  const right = channels > 1 ? floatTo16BitPCM(audioBuffer.getChannelData(1)) : left;
  const blockSize = 1152;
  const mp3Data = [];
  
  let blockCount = 0;
  for (let i = 0; i < left.length; i += blockSize) {
    const mp3buf = channels > 1
      ? mp3encoder.encodeBuffer(left.subarray(i, i + blockSize), right.subarray(i, i + blockSize))
      : mp3encoder.encodeBuffer(left.subarray(i, i + blockSize));
    if (mp3buf.length > 0) mp3Data.push(new Uint8Array(mp3buf));
    
    blockCount++;
    if (blockCount % 100 === 0) {
      // Yield to the main thread to prevent the browser UI from freezing
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  const end = mp3encoder.flush();
  if (end.length > 0) mp3Data.push(new Uint8Array(end));
  if (!mp3Data.length) throw new Error('MP3 encoder produced empty output');
  return new Blob(mp3Data, { type: 'audio/mpeg' });
}

export async function renderScoreToMp3(score) {
  if (!score?.tracks?.length) throw new Error('Invalid score');

  await Tone.start();
  const bpm = score.bpm || 100;
  const beatSec = 60 / bpm;
  const duration = computeScoreDuration(score, beatSec) + 0.5;

  const toneBuffer = await Tone.Offline(async ({ transport }) => {
    transport.bpm.value = bpm;
    const { fxIn, master } = buildScoreFxChain(score, Tone.getDestination());
    const parts = collectScoreParts(score, true);
    wireScoreInstruments(score, fxIn, master, parts);
    await Tone.loaded();
    scheduleScoreNotes(transport, {
      score,
      beatSec,
      instMap: parts.instMap,
      drums: parts.drums,
      sub: parts.sub
    });
    transport.start(0);
  }, duration, 1);

  const audioBuffer = toneBuffer.get();
  if (!audioBuffer || audioBuffer.length === 0) {
    throw new Error('Offline render produced an empty buffer');
  }
  return encodeAudioBufferToMp3(audioBuffer);
}

function sanitizeFilenamePart(value, fallback) {
  const cleaned = String(value ?? fallback)
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '');
  return cleaned || fallback;
}

export function buildSongExportBasename(song) {
  const artist = sanitizeFilenamePart(song?.artist, 'Artist');
  const album = sanitizeFilenamePart(song?.album, 'Album');
  const title = sanitizeFilenamePart(song?.title, 'Title');
  const base = `${artist} - ${album} - ${title}`;
  return base.slice(0, 180) || 'Song';
}

export async function downloadSongZip(song, details) {
  if (!details?.music) throw new Error('Missing music score');
  const mp3Blob = await renderScoreToMp3(details.music);
  const JSZip = (await import('jszip')).default;
  const baseName = buildSongExportBasename(song);
  const zip = new JSZip();
  zip.file(`${baseName}.mp3`, mp3Blob);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const blobUrl = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${baseName}.zip`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(blobUrl);
  }, 60_000);
}
