const seedrandom = require('seedrandom');

function getRecordSeed(globalSeed, page, absoluteIndex) {
  return `${globalSeed}-${page}-${absoluteIndex}`;
}

function makeRng(seed) {
  const rng = seedrandom(String(seed));
  // Прогрев: соседние seed дают похожие первые значения — отбрасываем 15 вызовов.
  for (let i = 0; i < 15; i++) rng();
  return rng;
}

function calculateFractionalLikes(average, rng) {
  const base = Math.floor(average);
  const frac = average - base;
  return base + (rng() < frac ? 1 : 0);
}

function times(n, fn) {
  return Array.from({ length: n }, (_, i) => fn(i));
}

module.exports = { getRecordSeed, makeRng, calculateFractionalLikes, times };
