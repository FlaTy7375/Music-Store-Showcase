const express = require('express');
const { normalizeGlobalSeed } = require('../lib/seed');
const { generateMetadata, generateDetails } = require('../services/songs');
const { generateCover } = require('../covers/generator');
const { CANONICAL_GENRES } = require('../services/music/genres');
const { loadLocaleBank } = require('../lib/locale');

const router = express.Router();
const PAGE_SIZE = 20;

// Вычисляет номер страницы по сквозному (абсолютному) индексу песни
function pageOf(absoluteIndex) {
  return Math.floor((absoluteIndex - 1) / PAGE_SIZE) + 1;
}

// Эндпоинт для получения списка песен (поддерживает пагинацию и фильтрацию по жанру)
router.get('/songs', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const seed = normalizeGlobalSeed(req.query.seed);
  const likes = parseFloat(req.query.likes) || 0;
  const locale = req.query.locale || 'en_US';
  const genre = (req.query.genre || '').trim();

  if (genre) {
    // Режим с фильтром по жанру: перебираем песни последовательно, пока не наберем PAGE_SIZE штук
    const startAfter = parseInt(req.query.offset) || 0;
    const MAX_SCAN = 6000;
    const songs = [];
    let idx = startAfter;
    let scanned = 0;
    while (songs.length < PAGE_SIZE && scanned < MAX_SCAN) {
      idx++; scanned++;
      const song = generateMetadata(seed, pageOf(idx), idx, likes, locale);
      if (song.genreKey === genre) songs.push(song);
    }
    const done = songs.length < PAGE_SIZE;
    return res.json({ songs, nextOffset: idx, done });
  }

  // Обычный режим, возвращаем фиксированную страницу из PAGE_SIZE песен
  const page = parseInt(req.query.page) || 1;
  const songs = [];
  for (let i = 0; i < PAGE_SIZE; i++) {
    const absoluteIndex = ((page - 1) * PAGE_SIZE) + i + 1;
    songs.push(generateMetadata(seed, page, absoluteIndex, likes, locale));
  }
  res.json(songs);
});

// Эндпоинт для получения списка доступных жанров на выбранном языке
router.get('/genres', (req, res) => {
  const locale = req.query.locale || 'en_US';
  const bank = loadLocaleBank(locale);
  const list = CANONICAL_GENRES.map((key, i) => ({ key, label: (bank.genres && bank.genres[i]) || key }));
  res.json(list);
});

// Эндпоинт для получения детальной информации о песне (текст, ревью, структура музыки)
router.get('/songs/:id/details', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const recordSeed = req.params.id;
  const locale = req.query.locale || 'en_US';

  try {
    const details = await generateDetails(recordSeed, locale);
    res.json(details);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Эндпоинт для генерации и отдачи jpeg изображения обложки
router.get('/covers/:id', (req, res) => {
  res.set('Cache-Control', 'public, max-age=31536000');
  const seed = req.params.id;
  const genre = req.query.genre || 'Pop';
  const size = parseInt(req.query.size, 10) || 600;
  const title = req.query.title || '';
  const artist = req.query.artist || '';

  try {
    const buffer = generateCover(seed, genre, size, title, artist);
    res.type('image/jpeg');
    res.send(buffer);
  } catch (e) {
    res.status(500).send('Error generating cover');
  }
});

module.exports = router;
