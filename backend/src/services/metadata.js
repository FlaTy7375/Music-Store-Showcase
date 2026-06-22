const { uniqueNamesGenerator } = require('unique-names-generator');
const { makeRng } = require('../lib/rng');
const { CANONICAL_GENRES, genreCatalog } = require('./music/genres');
const { fakerEN_US } = require('@faker-js/faker');

function seedFaker(faker, seed) {
  faker.seed(typeof seed === 'number' ? seed : 0);
}

const { loadLocaleBank } = require('../lib/locale');

function pickFromBank(bank, keys, rng) {
  const list = Array.isArray(keys) ? keys : [keys];
  for (const key of list) {
    const arr = bank[key] || bank[`${key}s`];
    if (Array.isArray(arr) && arr.length) {
      return arr[Math.floor(rng() * arr.length)];
    }
  }
  return '';
}

function capitalizeWords(str) {
  return String(str || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatGeneratedTitle(str, bank) {
  const cleaned = String(str || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return cleaned;
  if (bank.titleCase === 'words') return capitalizeWords(cleaned);
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function fillPattern(pattern, bank, rng) {
  const pick = (keys) => pickFromBank(bank, keys, rng);
  return String(pattern).replace(/\{(\w+)\}/g, (_, token) => {
    switch (token) {
      case 'titlePhrase': return pick(['titlePhrases', 'titlePhrase']);
      case 'albumPhrase': return pick(['albumPhrases', 'albumPhrase']);
      case 'albumPrefix': return bank.albumPrefix || pick(['albumPrefix']);
      case 'subject': return pick(['subjects', 'subject']);
      case 'verb': return pick(['verbs', 'verb']);
      case 'adjective': return pick(['adjectives', 'adjective']);
      case 'noun': return pick(['nouns', 'noun']);
      case 'phrase': return pick(['phrases', 'phrase']);
      default: return '';
    }
  });
}

function generateFromPatterns(bank, patternKey, rng) {
  const patterns = bank[patternKey];
  if (!Array.isArray(patterns) || !patterns.length) return '';
  const pattern = patterns[Math.floor(rng() * patterns.length)];
  return formatGeneratedTitle(fillPattern(pattern, bank, rng), bank);
}

function genreKeyFromFaker(fakerGenre) {
  const g = String(fakerGenre || '').toLowerCase();
  for (const rule of genreCatalog.keywordRules) {
    if (new RegExp(rule.pattern, 'i').test(g)) return rule.key;
  }
  let h = 2166136261;
  for (let i = 0; i < g.length; i++) {
    h ^= g.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return CANONICAL_GENRES[(h >>> 0) % CANONICAL_GENRES.length];
}

function localizedGenreLabel(localeKey, genreKey, fakerGenre) {
  try {
    const bank = loadLocaleBank(localeKey);
    const idx = CANONICAL_GENRES.indexOf(genreKey);
    if (idx >= 0 && bank.genres?.[idx]) return bank.genres[idx];
  } catch (e) {  }
  return fakerGenre;
}

function generateCanonicalGenreKey(recordSeed) {
  const genreSeed = makeRng(`${recordSeed}-genre`).int32();
  seedFaker(fakerEN_US, genreSeed);
  const fakerGenre = fakerEN_US.music.genre();
  return { genreKey: genreKeyFromFaker(fakerGenre), fakerGenre };
}

function generateTitle(localeKey, seed) {
  const bank = loadLocaleBank(localeKey);
  const rng = makeRng(seed);
  return generateFromPatterns(bank, 'titlePatterns', rng) || pickFromBank(bank, ['titlePhrases'], rng);
}

function generateAlbumTitle(localeKey, seed) {
  const bank = loadLocaleBank(localeKey);
  const rng = makeRng(seed);
  return generateFromPatterns(bank, 'albumPatterns', rng) || pickFromBank(bank, ['albumPhrases'], rng);
}

function generatePersonName(bank, seed) {
  const first = bank.artistFirstNames;
  const last = bank.artistLastNames;
  if (!Array.isArray(first) || !first.length || !Array.isArray(last) || !last.length) {
    return generateBandName(bank, seed);
  }
  return uniqueNamesGenerator({
    dictionaries: [first, last],
    separator: ' ',
    style: 'capital',
    seed: `${seed}-person`
  });
}

function generateBandName(bank, seed) {
  const adjectives = bank.adjectives;
  const nouns = bank.nouns;
  if (!Array.isArray(adjectives) || !adjectives.length || !Array.isArray(nouns) || !nouns.length) {
    return generatePersonName(bank, `${seed}-fallback`);
  }
  return uniqueNamesGenerator({
    dictionaries: [adjectives, nouns],
    separator: ' ',
    style: 'capital',
    seed: `${seed}-band`
  });
}

function generateLastName(bank, seed) {
  const last = bank.artistLastNames;
  if (!Array.isArray(last) || !last.length) return generatePersonName(bank, seed);
  return uniqueNamesGenerator({
    dictionaries: [last],
    length: 1,
    style: 'capital',
    seed
  });
}

function pickArtistStyle(bank, rng) {
  const w = bank.artistStyleWeights || { person: 0.45, band: 0.35, duo: 0.2, trio: 0 };
  const roll = rng();
  const trioEnd = w.trio || 0;
  const personEnd = trioEnd + (w.person || 0);
  const bandEnd = personEnd + (w.band || 0);
  if (roll < trioEnd) return 'trio';
  if (roll < personEnd) return 'person';
  if (roll < bandEnd) return 'band';
  return 'duo';
}

function generateArtist(localeKey, seed) {
  const bank = loadLocaleBank(localeKey);
  const rng = makeRng(`${seed}-artist-style`);
  const style = pickArtistStyle(bank, rng);

  if (style === 'trio') {
    const sep = bank.artistTrioSeparator || '';
    return [
      generateLastName(bank, `${seed}-t1`),
      generateLastName(bank, `${seed}-t2`),
      generateLastName(bank, `${seed}-t3`)
    ].join(` ${String(sep).trim()} `);
  }
  if (style === 'person') return generatePersonName(bank, seed);
  if (style === 'band') return generateBandName(bank, seed);

  const sep = bank.artistDuoSeparator || '';
  return `${generatePersonName(bank, `${seed}-d1`)} ${sep} ${generatePersonName(bank, `${seed}-d2`)}`;
}

function generateAlbum(localeKey, recordSeed, albumSeed) {
  const bank = loadLocaleBank(localeKey);
  const rng = makeRng(`${recordSeed}-album-roll`);
  const singleChance = typeof bank.singleAlbumChance === 'number' ? bank.singleAlbumChance : 0.4;
  if (rng() <= singleChance) {
    return bank.singleLabel || generateAlbumTitle(localeKey, albumSeed);
  }
  return generateAlbumTitle(localeKey, albumSeed);
}

function generateSongMetadata(recordSeed, localeKey) {
  const titleSeed = `${recordSeed}-title`;
  const albumSeed = `${recordSeed}-album`;
  const { genreKey, fakerGenre } = generateCanonicalGenreKey(recordSeed);
  const genre = localizedGenreLabel(localeKey, genreKey, fakerGenre);

  return {
    title: generateTitle(localeKey, titleSeed),
    artist: generateArtist(localeKey, `${recordSeed}-artist`),
    album: generateAlbum(localeKey, recordSeed, albumSeed),
    genre,
    genreKey
  };
}

module.exports = { generateSongMetadata };
