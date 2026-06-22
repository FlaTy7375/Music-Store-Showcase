import { LayoutGrid, List } from 'lucide-react';
import Tip from '../../../shared/ui/tip/Tip';
import { getT } from '../../../shared/config/i18n';
import './ViewToggle.css';

export default function ViewToggle({ viewMode, onChange, locale }) {
  const t = getT(locale);

  return (
    <div className="view-toggle-row">
      <div className="view-toggle glass-panel">
        <Tip label={t('tableView')} placement="bottom">
          <button
            type="button"
            className={`view-toggle-btn${viewMode === 'table' ? ' active' : ''}`}
            onClick={() => onChange('table')}
          >
            <List size={20} />
          </button>
        </Tip>
        <Tip label={t('galleryView')} placement="bottom">
          <button
            type="button"
            className={`view-toggle-btn${viewMode === 'gallery' ? ' active' : ''}`}
            onClick={() => onChange('gallery')}
          >
            <LayoutGrid size={20} />
          </button>
        </Tip>
      </div>
    </div>
  );
}
