import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import debounce from 'lodash.debounce';
import Toolbar from '../../../widgets/toolbar/ui/Toolbar';
import TableView from '../../../widgets/table-view/ui/TableView';
import GalleryView from '../../../widgets/gallery-view/ui/GalleryView';
import ViewToggle from '../../../widgets/view-toggle/ui/ViewToggle';
import PlayerBar from '../../../widgets/player-bar/ui/PlayerBar';
import { playMusic, stopMusic, pauseMusic, resumeMusic } from '../../../shared/lib/audio';
import { getT } from '../../../shared/config/i18n';
import { API, PAGE_SIZE } from '../../../shared/config/api';

export default function ShowcasePage() {
  const [locale, setLocale] = useState('en_US');
  const [seed, setSeed] = useState('12345');
  const [likes, setLikes] = useState(0);
  const [viewMode, setViewMode] = useState('table');

  const [songs, setSongs] = useState([]);
  const [page, setPage] = useState(1);
  const [galleryPage, setGalleryPage] = useState(1);
  const [genreFilter, setGenreFilter] = useState('');
  const [genreOptions, setGenreOptions] = useState([]);
  const [nextOffset, setNextOffset] = useState(0);
  const [noMore, setNoMore] = useState(false);

  const [activeSong, setActiveSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  const shuffleRef = useRef(false);
  const repeatRef = useRef(false);
  const songsRef = useRef([]);
  const localeRef = useRef(locale);
  const lastPlayRef = useRef(null);
  const playSongRef = useRef(null);
  const detailsCacheRef = useRef({});
  const queueRef = useRef([]);
  const pageRef = useRef(1);
  const seedRef = useRef(seed);
  const likesRef = useRef(likes);
  const genreFilterRef = useRef(genreFilter);
  const viewModeRef = useRef(viewMode);
  const nextOffsetRef = useRef(0);
  const noMoreRef = useRef(false);
  const setSongsRef = useRef(null);
  const setPageRef = useRef(null);
  const setNextOffsetRef = useRef(null);
  const setNoMoreRef = useRef(null);

  // Refs нужны колбэкам плеера и debounce — они не должны замыкать устаревший state.
  useEffect(() => { shuffleRef.current = shuffle; }, [shuffle]);
  useEffect(() => { repeatRef.current = repeat; }, [repeat]);
  useEffect(() => { songsRef.current = songs; }, [songs]);
  useEffect(() => { localeRef.current = locale; }, [locale]);
  useEffect(() => { pageRef.current = page; }, [page]);
  useEffect(() => { seedRef.current = seed; }, [seed]);
  useEffect(() => { likesRef.current = likes; }, [likes]);
  useEffect(() => { genreFilterRef.current = genreFilter; }, [genreFilter]);
  useEffect(() => { viewModeRef.current = viewMode; }, [viewMode]);
  useEffect(() => { nextOffsetRef.current = nextOffset; }, [nextOffset]);
  useEffect(() => { noMoreRef.current = noMore; }, [noMore]);

  useEffect(() => {
    setSongsRef.current = setSongs;
    setPageRef.current = setPage;
    setNextOffsetRef.current = setNextOffset;
    setNoMoreRef.current = setNoMore;
  }, []);

  const getPlaybackQueue = () => {
    const all = songsRef.current;
    if (viewModeRef.current === 'table' && genreFilterRef.current) {
      const p = pageRef.current;
      return all.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
    }
    return all;
  };

  useEffect(() => {
    queueRef.current = getPlaybackQueue();
  }, [songs, page, viewMode, genreFilter]);

  const pickNextSong = (list, current, shuffled) => {
    if (!current || !list.length) return null;
    if (shuffled && list.length > 1) {
      const others = list.filter((s) => s.id !== current.id);
      return others[Math.floor(Math.random() * others.length)] || null;
    }
    let idx = list.findIndex((s) => s.id === current.id);
    if (idx >= 0 && idx < list.length - 1) return list[idx + 1];
    if (current.index != null) {
      const sorted = [...list].sort((a, b) => a.index - b.index);
      const pos = sorted.findIndex((s) => s.id === current.id);
      if (pos >= 0 && pos < sorted.length - 1) return sorted[pos + 1];
      return sorted.find((s) => s.index > current.index) || null;
    }
    return null;
  };

  const pickPrevSong = (list, current, shuffled) => {
    if (!current || !list.length) return null;
    if (shuffled && list.length > 1) {
      const others = list.filter((s) => s.id !== current.id);
      return others[Math.floor(Math.random() * others.length)] || null;
    }
    let idx = list.findIndex((s) => s.id === current.id);
    if (idx > 0) return list[idx - 1];
    if (current.index != null) {
      const sorted = [...list].sort((a, b) => a.index - b.index);
      const pos = sorted.findIndex((s) => s.id === current.id);
      if (pos > 0) return sorted[pos - 1];
      const prev = [...sorted].reverse().find((s) => s.index < current.index);
      return prev || null;
    }
    return null;
  };

  const fetchSongDetails = async (target) => {
    if (detailsCacheRef.current[target.id]) return detailsCacheRef.current[target.id];
    const res = await axios.get(
      `${API}/songs/${encodeURIComponent(target.id)}/details`,
      { params: { locale: localeRef.current } }
    );
    detailsCacheRef.current[target.id] = res.data;
    return res.data;
  };

  const stopPlaybackUi = () => {
    stopMusic();
    setIsPlaying(false);
    setPaused(false);
  };

  const playTarget = useCallback(async (target, details = null) => {
    if (!target) { stopPlaybackUi(); return; }
    const play = playSongRef.current;
    if (!play) { stopPlaybackUi(); return; }
    try {
      const resolved = details || await fetchSongDetails(target);
      const ok = await play(target, resolved);
      if (ok === false) stopPlaybackUi();
    } catch (e) {
      console.error(e);
      stopPlaybackUi();
    }
  }, []);

  const tryLoadNextPage = async () => {
    const nextPage = pageRef.current + 1;
    const res = await axios.get(`${API}/songs`, {
      params: { page: nextPage, seed: seedRef.current, likes: likesRef.current, locale: localeRef.current }
    });
    const nextSongs = res.data || [];
    if (!nextSongs.length) return null;
    setSongsRef.current?.(nextSongs);
    setPageRef.current?.(nextPage);
    queueRef.current = nextSongs;
    songsRef.current = nextSongs;
    pageRef.current = nextPage;
    return nextSongs[0];
  };

  const tryLoadMoreFiltered = async () => {
    if (noMoreRef.current) return null;
    const res = await axios.get(`${API}/songs`, {
      params: {
        seed: seedRef.current,
        likes: likesRef.current,
        locale: localeRef.current,
        genre: genreFilterRef.current,
        offset: nextOffsetRef.current
      }
    });
    const batch = res.data.songs || [];
    const done = !!res.data.done;
    const newOffset = res.data.nextOffset ?? nextOffsetRef.current;
    if (!batch.length && done) {
      noMoreRef.current = true;
      setNoMoreRef.current?.(true);
      return null;
    }
    const merged = [...songsRef.current, ...batch];
    songsRef.current = merged;
    setSongsRef.current?.(merged);
    nextOffsetRef.current = newOffset;
    setNextOffsetRef.current?.(newOffset);
    if (done) {
      noMoreRef.current = true;
      setNoMoreRef.current?.(true);
    }
    queueRef.current = getPlaybackQueue();
    const current = lastPlayRef.current?.song;
    return current ? pickNextSong(queueRef.current, current, shuffleRef.current) : batch[0] || null;
  };

  const onTrackEndedRef = useRef(() => { });

  useEffect(() => {
    onTrackEndedRef.current = () => {
      // Автопереходm, repeat - тот же трек, иначе следующий
      if (repeatRef.current && lastPlayRef.current) {
        const { song, details } = lastPlayRef.current;
        void playTarget(song, details);
        return;
      }

      const list = getPlaybackQueue();
      const current = lastPlayRef.current?.song;
      if (!current || !list.length) { stopPlaybackUi(); return; }

      const target = pickNextSong(list, current, shuffleRef.current);

      if (!target && viewModeRef.current === 'table') {
        const loader = genreFilterRef.current ? tryLoadMoreFiltered : tryLoadNextPage;
        loader()
          .then((next) => {
            if (next) {
              const cached = detailsCacheRef.current[next.id];
              void playTarget(next, cached);
            } else stopPlaybackUi();
          })
          .catch(() => stopPlaybackUi());
        return;
      }

      if (!target && viewModeRef.current === 'gallery' && genreFilterRef.current && !noMoreRef.current) {
        tryLoadMoreFiltered()
          .then((next) => {
            if (next) {
              const cached = detailsCacheRef.current[next.id];
              void playTarget(next, cached);
            } else stopPlaybackUi();
          })
          .catch(() => stopPlaybackUi());
        return;
      }

      if (!target) { stopPlaybackUi(); return; }

      const cached = detailsCacheRef.current[target.id];
      void playTarget(target, cached);
    };
  });

  const onTrackEnded = useCallback(() => {
    onTrackEndedRef.current();
  }, []);

  const handlePlaySong = useCallback(async (song, details) => {
    lastPlayRef.current = { song, details };
    detailsCacheRef.current[song.id] = details;
    setActiveSong(song);
    setIsPlaying(true);
    setPaused(false);
    const ok = await playMusic(details.music, onTrackEnded);
    if (ok === false) {
      stopPlaybackUi();
      return false;
    }

    const list = getPlaybackQueue();
    const next = pickNextSong(list, song, false);
    if (next && !detailsCacheRef.current[next.id]) {
      fetchSongDetails(next).catch(() => { });
    }
    return true;
  }, [onTrackEnded]);

  useEffect(() => { playSongRef.current = handlePlaySong; }, [handlePlaySong]);

  const advanceQueue = useCallback(async (direction) => {
    const list = getPlaybackQueue();
    const current = lastPlayRef.current?.song || activeSong;
    if (!current || !list.length) return;
    const target = direction > 0
      ? pickNextSong(list, current, shuffleRef.current)
      : pickPrevSong(list, current, shuffleRef.current);
    await playTarget(target);
  }, [activeSong, playTarget]);

  const handleStopSong = () => {
    stopMusic();
    setIsPlaying(false);
    setPaused(false);
    setActiveSong(null);
    lastPlayRef.current = null;
  };

  const fetchCatalogRef = useRef(null);
  const debouncedResetRef = useRef(null);
  const debouncedLocaleReloadRef = useRef(null);

  const fetchUnfilteredPage = (pageNum) => {
    axios.get(`${API}/songs`, { params: { page: pageNum, seed, likes, locale } })
      .then(r => setSongs(r.data))
      .catch(e => console.error(e));
  };

  const loadMoreFiltered = () => {
    if (noMore) return;
    axios.get(`${API}/songs`, { params: { seed, likes, locale, genre: genreFilter, offset: nextOffset } })
      .then(r => {
        setSongs(prev => [...prev, ...(r.data.songs || [])]);
        setNextOffset(r.data.nextOffset || nextOffset);
        setNoMore(!!r.data.done);
      })
      .catch(e => console.error(e));
  };

  const fetchCatalog = useCallback((p) => {
    // смена языка без остановки текущего трека, с обновлением метаданных в списке.
    const base = { seed: p.seed, likes: p.likes, locale: p.locale };
    const playingId = p.keepPlayback ? lastPlayRef.current?.song?.id : null;

    const syncActiveSong = (list) => {
      setSongs(list);
      if (playingId) {
        const updated = list.find((s) => s.id === playingId);
        if (updated) {
          setActiveSong(updated);
          if (lastPlayRef.current) {
            lastPlayRef.current = { ...lastPlayRef.current, song: updated };
          }
        }
      }
    };

    if (p.genre) {
      const minCount = p.keepPlayback ? Math.max(songsRef.current.length, PAGE_SIZE) : PAGE_SIZE;
      let all = [];
      let offset = 0;
      let done = false;

      const pull = () => axios.get(`${API}/songs`, { params: { ...base, genre: p.genre, offset } })
        .then((r) => {
          all = all.concat(r.data.songs || []);
          offset = r.data.nextOffset ?? offset;
          done = !!r.data.done;
          if (!p.keepPlayback) {
            setSongs(all);
            setNextOffset(offset);
            setNoMore(done);
            return;
          }
          if (done || all.length >= minCount || !(r.data.songs || []).length) {
            syncActiveSong(all);
            setNextOffset(offset);
            setNoMore(done);
            return;
          }
          return pull();
        });

      return pull().catch((e) => console.error(e));
    }

    const pageNum = p.keepPlayback ? pageRef.current : 1;
    return axios.get(`${API}/songs`, { params: { ...base, page: pageNum } })
      .then((r) => {
        if (p.keepPlayback) syncActiveSong(r.data);
        else setSongs(r.data);
      })
      .catch((e) => console.error(e));
  }, []);

  useEffect(() => {
    fetchCatalogRef.current = fetchCatalog;
  }, [fetchCatalog]);

  useEffect(() => {
    debouncedResetRef.current = debounce((p) => fetchCatalogRef.current?.(p), 300);
    debouncedLocaleReloadRef.current = debounce(
      (p) => fetchCatalogRef.current?.({ ...p, keepPlayback: true }),
      300
    );
    return () => {
      debouncedResetRef.current?.cancel();
      debouncedLocaleReloadRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    handleStopSong();
    setPage(1);
    setGalleryPage(1);
    setNextOffset(0);
    setNoMore(false);
    window.scrollTo(0, 0);
    debouncedResetRef.current?.({ seed, likes, locale, genre: genreFilter });
  }, [seed, likes, genreFilter, locale]);

  useEffect(() => {
    setPage(1);
    setGalleryPage(1);
    setNextOffset(0);
    setNoMore(false);
    window.scrollTo(0, 0);
    debouncedLocaleReloadRef.current?.({ seed, likes, locale, genre: genreFilter });
  }, [locale, seed, likes, genreFilter]);

  useEffect(() => {
    axios.get(`${API}/genres`, { params: { locale } })
      .then(r => setGenreOptions(r.data))
      .catch(() => setGenreOptions([]));
  }, [locale]);

  const goToPage = (newPage) => {
    if (newPage < 1) return;
    setPage(newPage);
    window.scrollTo(0, 0);
    if (genreFilter) {
      if (newPage * PAGE_SIZE > songs.length && !noMore) loadMoreFiltered();
    } else {
      fetchUnfilteredPage(newPage);
    }
  };

  const fetchMoreGallery = () => {
    if (genreFilter) {
      loadMoreFiltered();
    } else {
      const np = galleryPage + 1;
      setGalleryPage(np);
      axios.get(`${API}/songs`, { params: { page: np, seed, likes, locale } })
        .then(r => setSongs(prev => [...prev, ...r.data]))
        .catch(e => console.error(e));
    }
  };

  const handleTogglePause = () => {
    if (!isPlaying) return;
    if (paused) { resumeMusic(); setPaused(false); }
    else { pauseMusic(); setPaused(true); }
  };

  const tableRows = genreFilter ? songs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : songs;
  const hasNextPage = genreFilter ? (page * PAGE_SIZE < songs.length || !noMore) : true;
  const galleryHasMore = genreFilter ? !noMore : true;

  const activeIdx = activeSong ? songs.findIndex(s => s.id === activeSong.id) : -1;
  const canPrev = shuffle ? songs.length > 1 && activeIdx >= 0 : activeIdx > 0;
  const canNext = shuffle ? songs.length > 1 && activeIdx >= 0 : activeIdx >= 0 && activeIdx < songs.length - 1;

  const t = getT(locale);

  return (
    <div className="app-container">
      <div className="header">
        <h1>{t('appTitle')}</h1>
        <p>{t('appSubtitle')}</p>
      </div>

      <Toolbar
        locale={locale} setLocale={setLocale}
        seed={seed} setSeed={setSeed}
        likes={likes} setLikes={setLikes}
        genreFilter={genreFilter} setGenreFilter={setGenreFilter}
        genreOptions={genreOptions}
      />

      <ViewToggle viewMode={viewMode} onChange={setViewMode} locale={locale} />

      {viewMode === 'table' ? (
        <TableView
          key={locale}
          songs={tableRows}
          page={page}
          onPrevPage={() => goToPage(page - 1)}
          onNextPage={() => goToPage(page + 1)}
          hasNext={hasNextPage}
          locale={locale}
          activeSongId={activeSong?.id}
          isPlaying={isPlaying}
          onPlay={handlePlaySong}
          onStop={handleStopSong}
        />
      ) : (
        <GalleryView
          key={locale}
          songs={songs}
          fetchMore={fetchMoreGallery}
          hasMore={galleryHasMore}
          locale={locale}
          activeSongId={activeSong?.id}
          isPlaying={isPlaying}
          paused={paused}
          onPlay={handlePlaySong}
          onTogglePause={handleTogglePause}
        />
      )}

      <PlayerBar
        song={activeSong}
        isPlaying={isPlaying}
        paused={paused}
        onTogglePause={handleTogglePause}
        onPrev={() => advanceQueue(-1)}
        onNext={() => advanceQueue(1)}
        canPrev={canPrev}
        canNext={canNext}
        shuffle={shuffle}
        onToggleShuffle={() => setShuffle(s => !s)}
        repeat={repeat}
        onToggleRepeat={() => setRepeat(r => !r)}
        locale={locale}
      />
    </div>
  );
}
