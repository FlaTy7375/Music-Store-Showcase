import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import InfiniteScroll from 'react-infinite-scroll-component';
import { Play, Pause, Download, Heart } from 'lucide-react';
import CoverArt from '../../../entities/song/ui/CoverArt';
import Tip from '../../../shared/ui/tip/Tip';
import LoadingIndicator from '../../../shared/ui/loading-indicator/LoadingIndicator';
import { getT } from '../../../shared/config/i18n';
import { API } from '../../../shared/config/api';
import { downloadSongZip } from '../../../shared/lib/audio';
import './GalleryView.css';

/**
 * Компонент галерейного представления каталога песен с бесконечным скроллом.
 * Отображает интерактивные карточки треков с обложками, кнопками воспроизведения и экспорта.
 */
export default function GalleryView({
  songs,
  fetchMore,
  hasMore = true,
  activeSongId,
  isPlaying,
  paused,
  onPlay,
  onTogglePause,
  locale
}) {
  const t = getT(locale);
  const [expandedId, setExpandedId] = useState(null);
  const [details, setDetails] = useState({});
  const [loadingIds, setLoadingIds] = useState({});
  const [exportingId, setExportingId] = useState(null);
  const pendingRef = useRef({});
  const detailsRef = useRef(details);

  useEffect(() => {
    detailsRef.current = details;
  }, [details]);

  // Скачиваем детальную информацию по песне (отзывы, музыку), чтоб не было повторных запросов
  const fetchDetails = useCallback(async (songId) => {
    if (detailsRef.current[songId]) return detailsRef.current[songId];
    if (pendingRef.current[songId]) return pendingRef.current[songId];

    setLoadingIds(prev => ({ ...prev, [songId]: true }));
    const promise = axios
      .get(`${API}/songs/${songId}/details`, { params: { locale } })
      .then((res) => {
        const data = res.data;
        setDetails(prev => ({ ...prev, [songId]: data }));
        return data;
      })
      .catch((err) => {
        console.error(err);
        return null;
      })
      .finally(() => {
        delete pendingRef.current[songId];
        setLoadingIds(prev => {
          const next = { ...prev };
          delete next[songId];
          return next;
        });
      });

    pendingRef.current[songId] = promise;
    return promise;
  }, [locale]);

  // Загружает детали воспроизводящейся песни
  useEffect(() => {
    if (!activeSongId) return;
    const song = songs.find((s) => s.id === activeSongId);
    if (song) fetchDetails(song.id);
  }, [activeSongId, songs, fetchDetails]);

  // Загружает детали песни при её раскрытии вручную
  useEffect(() => {
    if (!expandedId) return;
    fetchDetails(expandedId);
  }, [expandedId, fetchDetails]);

  // Начинает фоновую предзагрузку деталей при наведении курсора на карточку
  const handleCardEnter = (song) => {
    fetchDetails(song.id);
  };

  // Переключает раскрытие карточки по клику
  const handleCardClick = (song) => {
    setExpandedId((prev) => (prev === song.id ? null : song.id));
  };

  // Обрабатывает запуск/паузу музыки
  const handlePlay = async (e, song) => {
    e.stopPropagation();
    const isActive = activeSongId === song.id && isPlaying;

    if (isActive) {
      onTogglePause();
      return;
    }

    const songDetails = await fetchDetails(song.id);
    if (songDetails) {
      onPlay(song, songDetails);
    }
  };

  // Запускает скачивание полной версии трека в zip архиве с mp3
  const handleExportClick = async (e, song) => {
    e.stopPropagation();
    if (exportingId) return;

    let songDetails = details[song.id];
    if (!songDetails) {
      setExportingId(song.id);
      songDetails = await fetchDetails(song.id);
      if (!songDetails) {
        setExportingId(null);
        return;
      }
    }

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
    <div className="music-panel">
      <InfiniteScroll
        dataLength={songs.length}
        next={fetchMore}
        hasMore={hasMore}
        loader={<p className="gallery-loading">{t('loading')}</p>}
        className="gallery-grid"
      >
        {songs.map(song => {
          const isCurrentTrack = activeSongId === song.id;
          const isPlayingHere = isCurrentTrack && isPlaying;
          const isPaused = isPlayingHere && paused;
          const isOpen = isCurrentTrack || expandedId === song.id;
          const isLoading = !!loadingIds[song.id];
          const isExporting = exportingId === song.id;
          const songDetails = details[song.id];

          return (
            <article
              key={song.id}
              className={`gallery-card${isOpen ? ' is-open' : ''}${isPlayingHere ? ' is-active' : ''}${isPaused ? ' is-paused' : ''}`}
              onMouseEnter={() => handleCardEnter(song)}
              onClick={() => handleCardClick(song)}
            >
              <div className="gallery-cover-wrapper">
                <CoverArt song={song} className="gallery-cover-art" />
                <span className="gallery-cover-tag gallery-genre-tag">{song.genre}</span>
                <span className="gallery-cover-tag gallery-likes-tag">
                  <Heart size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                  <span>{song.likes}</span>
                </span>

                <div className="gallery-cover-overlay">
                  <div className="gallery-hover-panel">
                    <div className="gallery-hover-meta">
                      <span className="gallery-hover-index">{t('colIndex')} {song.index}</span>
                      <span className="gallery-hover-album">{song.album}</span>
                    </div>
                    {isLoading && !songDetails ? (
                      <LoadingIndicator size="sm" className="gallery-hover-loading" ariaLabel={t('loadingDetails')} />
                    ) : songDetails ? (
                      <>
                        <p className="review gallery-hover-review">
                          <strong>{t('review')}:</strong> &ldquo;{songDetails.review}&rdquo;
                        </p>
                        <div className="gallery-hover-toolbar">
                          <Tip label={isPlayingHere && !isPaused ? t('pauseTrack') : t('play')}>
                            <button
                              type="button"
                              className={`gallery-toolbar-btn gallery-toolbar-btn--play${isPlayingHere && !isPaused ? ' is-active' : ''}`}
                              disabled={isLoading && !isPlayingHere}
                              onClick={(e) => handlePlay(e, song)}
                            >
                              {isLoading && !isPlayingHere ? (
                                <LoadingIndicator size="xs" className="gallery-toolbar-spinner" />
                              ) : isPlayingHere && !isPaused ? (
                                <Pause size={14} fill="currentColor" strokeWidth={0} />
                              ) : (
                                <Play size={14} fill="currentColor" strokeWidth={0} className="gallery-toolbar-play-icon" />
                              )}
                              <span>{isPlayingHere && !isPaused ? t('pauseTrack') : t('play')}</span>
                            </button>
                          </Tip>

                          <Tip label={t('exportZip')}>
                            <button
                              type="button"
                              className="gallery-toolbar-btn gallery-toolbar-btn--export"
                              disabled={isExporting}
                              onClick={(e) => handleExportClick(e, song)}
                            >
                              <Download size={14} />
                              <span>{isExporting ? '…' : 'ZIP'}</span>
                            </button>
                          </Tip>
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="gallery-card-header">
                <h3 className="gallery-card-title">{song.title}</h3>
                <p className="gallery-card-artist">{song.artist}</p>
              </div>
            </article>
          );
        })}
      </InfiniteScroll>
    </div>
  );
}
