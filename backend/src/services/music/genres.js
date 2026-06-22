const genreCatalog = require('../../config/genreCatalog.json');
const { profiles: GENRE_PROFILES } = require('../../config/genreProfiles.json');

const CANONICAL_GENRES = genreCatalog.canonicalKeys;

function genreKeyFromIndex(index) {
  return CANONICAL_GENRES[index] || 'Pop';
}

function getProfile(genreKey) {
  return GENRE_PROFILES[genreKey] || GENRE_PROFILES.Pop;
}

module.exports = { CANONICAL_GENRES, GENRE_PROFILES, getProfile, genreKeyFromIndex, genreCatalog };
