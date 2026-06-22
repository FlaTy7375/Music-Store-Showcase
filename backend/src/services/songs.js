const { getRecordSeed, makeRng, calculateFractionalLikes } = require('../lib/rng');
const { generateMusicScore } = require('./music');
const { generateSongMetadata } = require('./metadata');
const { loadLocaleBank } = require('../lib/locale');

// Разбирает составной сид записи на глобальный сид, страницу и порядковый индекс песни
function parseRecordSeed(recordSeed) {
  const m = String(recordSeed).match(/^(.*)-(\d+)-(\d+)$/);
  if (!m) throw new Error(`Invalid record seed: ${recordSeed}`);
  return {
    globalSeed: m[1],
    page: parseInt(m[2], 10),
    absoluteIndex: parseInt(m[3], 10)
  };
}

// Выбирает случайное слово/фразу из языкового словаря для генерации текстов
function pickFromBank(bank, category, rng) {
  const lists = [bank[category + 's'], bank[category]];
  for (const arr of lists) {
    if (Array.isArray(arr) && arr.length) {
      return arr[Math.floor(rng() * arr.length)];
    }
  }
  return '';
}

// Генерирует базовые метаданные песни (название, автор, альбом, жанр, лайки)
function generateMetadata(globalSeed, page, absoluteIndex, likesPerSong, localeKey) {
  const recordSeed = getRecordSeed(globalSeed, page, absoluteIndex);
  const meta = generateSongMetadata(recordSeed, localeKey);

  const likesRng = makeRng(`${recordSeed}-likes`);
  const actualLikes = calculateFractionalLikes(likesPerSong, likesRng);

  return {
    id: recordSeed,
    index: absoluteIndex,
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    genre: meta.genre,
    genreKey: meta.genreKey,
    likes: actualLikes
  };
}

// Генерирует расширенные детали песни (ссылку на обложку, фейковый отзыв и нотную структуру)
async function generateDetails(recordSeed, localeKey) {
  const { globalSeed, page, absoluteIndex } = parseRecordSeed(recordSeed);
  const metadata = generateMetadata(globalSeed, page, absoluteIndex, 0, localeKey);

  const { COVER_CACHE_VERSION } = require('../config/coverVersion');
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
  const coverUrl = `${backendUrl}/api/covers/${recordSeed}?genre=${encodeURIComponent(metadata.genreKey)}&v=${COVER_CACHE_VERSION}`;

  const reviewRng = makeRng(`${recordSeed}-review`);
  const bank = loadLocaleBank(localeKey);

  const reviewTemplate = bank.reviewTemplates[Math.floor(reviewRng() * bank.reviewTemplates.length)];
  const verb = pickFromBank(bank, bank.verbsInf?.length ? 'verbsInf' : 'verb', reviewRng);
  const adjective = pickFromBank(bank, 'adjective', reviewRng);
  const noun = pickFromBank(bank, 'noun', reviewRng);
  const phrase = pickFromBank(bank, 'phrase', reviewRng) || `${adjective} ${noun}`.trim();

  const review = reviewTemplate
    .replace(/{verb}/g, verb)
    .replace(/{adjective}/g, adjective)
    .replace(/{noun}/g, noun)
    .replace(/{phrase}/g, phrase);

  const music = generateMusicScore(recordSeed, metadata.genreKey);

  return { coverUrl, review, music };
}

module.exports = { generateMetadata, generateDetails, parseRecordSeed };
