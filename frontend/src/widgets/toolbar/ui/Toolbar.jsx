import { Shuffle, Minus, Plus } from 'lucide-react';
import { LOCALES, getT } from '../../../shared/config/i18n';
import Tip from '../../../shared/ui/tip/Tip';
import CustomSelect from '../../../shared/ui/custom-select/CustomSelect';
import { sanitizeSeedInput, normalizeSeedInput, randomUint64Seed } from '../../../shared/lib/seed';
import './Toolbar.css';

export default function Toolbar({ locale, setLocale, seed, setSeed, likes, setLikes, genreFilter, setGenreFilter, genreOptions = [] }) {
  const t = getT(locale);

  const handleRandomSeed = () => {
    setSeed(randomUint64Seed());
  };

  const handleSeedChange = (e) => {
    setSeed(sanitizeSeedInput(e.target.value));
  };

  const handleSeedBlur = () => {
    const normalized = normalizeSeedInput(seed);
    setSeed(normalized ?? '0');
  };

  const bumpLikes = (delta) => {
    const next = Math.round((likes + delta) * 10) / 10;
    setLikes(Math.max(0, Math.min(10, next)));
  };

  const localeOptions = LOCALES.map((l) => ({ value: l.code, label: l.label }));
  const genreOptionsUi = [
    { value: '', label: t('allGenres') },
    ...genreOptions.map((g) => ({ value: g.key, label: g.label }))
  ];

  return (
    <div className="toolbar glass-panel">
      <div className="toolbar-group">
        <label className="toolbar-label">{t('language')}</label>
        <Tip label={t('tipLanguage')} placement="bottom">
          <CustomSelect
            value={locale}
            onChange={setLocale}
            options={localeOptions}
            className="custom-select--wide"
          />
        </Tip>
      </div>

      <div className="toolbar-group toolbar-group--seed">
        <label className="toolbar-label">{t('seed')}</label>
        <div className="toolbar-inline-row">
          <Tip label={t('tipSeed')} placement="bottom">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="toolbar-input toolbar-input--seed"
              value={seed}
              onChange={handleSeedChange}
              onBlur={handleSeedBlur}
              placeholder={t('seedPlaceholder')}
              aria-label={t('seed')}
            />
          </Tip>
          <Tip label={t('randomSeed')} placement="bottom">
            <button type="button" className="toolbar-icon-btn toolbar-icon-btn--shuffle" onClick={handleRandomSeed}>
              <Shuffle size={17} />
            </button>
          </Tip>
        </div>
      </div>

      <div className="toolbar-group">
        <label className="toolbar-label">{t('avgLikes')}</label>
        <Tip label={t('tipLikes')} placement="bottom">
          <div className="custom-stepper">
            <button type="button" className="stepper-btn" onClick={() => bumpLikes(-0.1)} aria-label="-0.1">
              <Minus size={14} />
            </button>
            <input
              type="number"
              className="stepper-input"
              step="0.1"
              min="0"
              max="10"
              value={likes}
              onChange={(e) => setLikes(Math.max(0, Math.min(10, parseFloat(e.target.value) || 0)))}
            />
            <button type="button" className="stepper-btn" onClick={() => bumpLikes(0.1)} aria-label="+0.1">
              <Plus size={14} />
            </button>
          </div>
        </Tip>
      </div>

      <div className="toolbar-group">
        <label className="toolbar-label">{t('genreFilter')}</label>
        <Tip label={t('tipGenreFilter')} placement="bottom">
          <CustomSelect
            value={genreFilter}
            onChange={setGenreFilter}
            options={genreOptionsUi}
            className="custom-select--wide"
          />
        </Tip>
      </div>
    </div>
  );
}
