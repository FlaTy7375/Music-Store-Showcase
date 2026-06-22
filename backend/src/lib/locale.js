function loadLocaleBank(localeKey) {
  try {
    return require(`../locales/${localeKey}.json`);
  } catch {
    return require('../locales/en_US.json');
  }
}

module.exports = { loadLocaleBank };
