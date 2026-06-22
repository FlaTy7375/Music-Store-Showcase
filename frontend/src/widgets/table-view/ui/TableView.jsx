import { useState, useRef, useLayoutEffect, Fragment } from 'react';
import axios from 'axios';
import { Play, Square, Download } from 'lucide-react';
import CoverArt from '../../../entities/song/ui/CoverArt';
import { coverUrl } from '../../../entities/song/lib/coverUrl';
import Tip from '../../../shared/ui/tip/Tip';
import LoadingIndicator from '../../../shared/ui/loading-indicator/LoadingIndicator';
import { getT } from '../../../shared/config/i18n';
import { API } from '../../../shared/config/api';
import { downloadSongZip } from '../../../shared/lib/audio';
import './TableView.css';

/**
 * Табличный блок песен с пагинацией.
 * По клику открывается детальная информация
 */
export default function TableView({ songs, page, onPrevPage, onNextPage, hasNext = true, locale, activeSongId, isPlaying, onPlay, onStop }) {
  const [expandedId, setExpandedId] = useState(null);
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(false);
  const [exportingId, setExportingId] = useState(null);
  const containerRef = useRef(null);
  const headerRef = useRef(null);
  const [headRuleTop, setHeadRuleTop] = useState(null);
  const t = getT(locale);

  // Эффект ResizeObserver для правильного адаптива таблицы и позиционирования ее линий
  useLayoutEffect(() => {
    const container = containerRef.current;
    const header = headerRef.current;
    if (!container || !header) return;

    const update = () => {
      const containerRect = container.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      setHeadRuleTop(headerRect.bottom - containerRect.top);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(header);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [songs, locale, t]);

  // Сворачивает или разворачивает строку таблицы с подгрузкой деталей трека с бэкенда
  const toggleRow = async (song) => {
    if (expandedId === song.id) {
      setExpandedId(null);
      if (activeSongId === song.id && isPlaying) {
        onStop();
      }
      return;
    }

    setExpandedId(song.id);
    if (!details[song.id]) {
      setLoading(true);
      try {
        const res = await axios.get(`${API}/songs/${song.id}/details`, {
          params: { locale }
        });
        setDetails(prev => ({ ...prev, [song.id]: res.data }));
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    }
  };

  // Переключает трек (запуск/остановка)
  const handlePlayClick = (e, song) => {
    e.stopPropagation();
    const isCurrentPlaying = activeSongId === song.id && isPlaying;
    if (isCurrentPlaying) {
      onStop();
    } else {
      const songDetails = details[song.id];
      if (songDetails) {
        onPlay(song, songDetails);
      }
    }
  };

  // Запускает экспорт полной версии трека в zip архив с mp3 файлом
  const handleExportClick = async (e, song) => {
    e.stopPropagation();
    const songDetails = details[song.id];
    if (!songDetails || exportingId) return;
    setExportingId(song.id);
    try {
      await downloadSongZip(song, songDetails);
    } catch (err) {
      console.error(err);
      alert(t('exportFailed'));
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="table-container glass-panel music-panel" ref={containerRef}>
      <div className="songs-grid">
        <div className="songs-grid-header" ref={headerRef}>
          <div className="songs-grid-cover-head" aria-hidden="true" />
          <div className="songs-grid-th">{t('colIndex')}</div>
          <div className="songs-grid-th">{t('colTitle')}</div>
          <div className="songs-grid-th">{t('colArtist')}</div>
          <div className="songs-grid-th">{t('colAlbum')}</div>
          <div className="songs-grid-th">{t('colGenre')}</div>
          <div className="songs-grid-th">{t('colLikes')}</div>
        </div>

        <div className="songs-grid-body">
          {songs.map((song, idx) => {
            const isExpanded = expandedId === song.id;
            const isSongPlaying = activeSongId === song.id && isPlaying;
            const songDetails = details[song.id];
            const isLast = idx === songs.length - 1;

            return (
              <Fragment key={song.id}>
                <Tip label={t('tipExpandRow')}>
                  <div
                    className={`songs-grid-line${isLast && !isExpanded ? ' is-last' : ''}`}
                    role="row"
                    onClick={() => toggleRow(song)}
                  >
                    <div className="songs-grid-cover" aria-hidden="true">
                      <img
                        src={coverUrl(song)}
                        alt=""
                        className="table-cover-thumb"
                        loading="lazy"
                      />
                    </div>
                    <div className="songs-grid-cell songs-grid-index">{song.index}</div>
                    <div className="songs-grid-cell">{song.title}</div>
                    <div className="songs-grid-cell">{song.artist}</div>
                    <div className="songs-grid-cell">{song.album}</div>
                    <div className="songs-grid-cell">{song.genre}</div>
                    <div className="songs-grid-cell">{song.likes}</div>
                  </div>
                </Tip>

                {isExpanded && (
                  <div className={`songs-grid-expanded${isLast ? ' is-last' : ''}`}>
                    {loading && !songDetails ? (
                      <LoadingIndicator size="md" className="details-loading" ariaLabel={t('loadingDetails')} />
                    ) : songDetails ? (
                      <div className="details-container">
                        <div className="cover-wrapper">
                          <CoverArt song={song} />
                        </div>
                        <div className="details-content">
                          <div className="details-song-meta">
                            <h3 className="details-title">{song.title}</h3>
                            <p className="details-artist">{song.artist}</p>
                          </div>

                          <div className="details-actions">
                            <Tip label={isSongPlaying ? t('stop') : t('play')}>
                              <button
                                type="button"
                                className="play-btn"
                                onClick={(e) => handlePlayClick(e, song)}
                              >
                                {isSongPlaying ? <Square size={18} /> : <Play size={18} />}
                                <span style={{ marginLeft: '5px' }}>
                                  {isSongPlaying ? t('stop') : t('play')}
                                </span>
                              </button>
                            </Tip>

                            <Tip label={t('exportZip')}>
                              <button
                                type="button"
                                className="export-btn"
                                disabled={exportingId === song.id}
                                onClick={(e) => handleExportClick(e, song)}
                              >
                                <Download size={18} />
                                <span style={{ marginLeft: '5px' }}>
                                  {exportingId === song.id ? t('exportingZip') : t('exportZip')}
                                </span>
                              </button>
                            </Tip>
                          </div>

                          <p className="review" style={{ marginTop: '0.5rem' }}>
                            <strong>{t('review')}:</strong> &ldquo;{songDetails.review}&rdquo;
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {headRuleTop != null && (
        <div
          className="table-full-rule table-full-rule--head"
          style={{ top: `${headRuleTop}px` }}
          aria-hidden="true"
        />
      )}

      <div className="pagination">
        <Tip label={t('tipPrevPage')} placement="bottom">
          <button type="button" onClick={onPrevPage} disabled={page === 1}>{t('prevPage')}</button>
        </Tip>
        <span>{t('page')} {page}</span>
        <Tip label={t('tipNextPage')} placement="bottom">
          <button type="button" onClick={onNextPage} disabled={!hasNext}>{t('nextPage')}</button>
        </Tip>
      </div>
    </div>
  );
}
