import { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Volume2 } from 'lucide-react';
import Tip from '../../../shared/ui/tip/Tip';
import { getT } from '../../../shared/config/i18n';
import { coverUrl } from '../../../entities/song/lib/coverUrl';
import {
  seekMusic, getDuration, getPosition, setVolume, getVolume
} from '../../../shared/lib/audio';
import './PlayerBar.css';

function fmtTime(s) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function PlayerBar({
  song, isPlaying, paused, onTogglePause, onPrev, onNext, canPrev, canNext,
  shuffle, onToggleShuffle, repeat, onToggleRepeat, locale
}) {
  const t = getT(locale);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeUi] = useState(() => {
    try {
      const saved = localStorage.getItem('playerVolume');
      const v = saved != null ? parseFloat(saved) : getVolume();
      return Number.isFinite(v) ? v : 0.75;
    } catch {
      return getVolume();
    }
  });
  const seekingRef = useRef(false);

  useEffect(() => {
    setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      if (!seekingRef.current) setPosition(getPosition());
      setDuration(getDuration());
    }, 400);
    return () => clearInterval(id);
  }, [isPlaying, song?.id]);

  if (!song) return null;

  const shownPosition = isPlaying ? position : 0;
  const shownDuration = isPlaying ? duration : 0;
  const max = shownDuration || 0;
  const progressPct = max > 0 ? (Math.min(shownPosition, max) / max) * 100 : 0;

  const handleSeek = (e) => {
    const v = parseFloat(e.target.value);
    setPosition(v);
    seekMusic(v);
  };

  const handleVolume = (e) => {
    const v = parseFloat(e.target.value);
    setVolumeUi(v);
    setVolume(v);
    try { localStorage.setItem('playerVolume', String(v)); } catch { /* недоступно */ }
  };

  return (
    <div className="player-bar">
      <div className="player-bar-left">
        <div className="player-cover">
          <img
            src={coverUrl(song)}
            alt={song.title}
            className="cover-img"
          />
        </div>
        <div className="player-bar-text">
          <div className="player-title">{song.title}</div>
          <div className="player-artist">{song.artist}</div>
        </div>
      </div>

      <div className="player-bar-center">
        <div className="player-controls">
          <Tip label={shuffle ? t('shuffleOn') : t('shuffleOff')}>
            <button
              type="button"
              className={`icon-btn${shuffle ? ' active' : ''}`}
              onClick={onToggleShuffle}
              aria-pressed={shuffle}
            >
              <Shuffle size={16} />
            </button>
          </Tip>
          <Tip label={t('prevTrack')}>
            <button type="button" className="icon-btn" onClick={onPrev} disabled={!canPrev}>
              <SkipBack size={20} />
            </button>
          </Tip>
          <Tip label={paused ? t('playTrack') : t('pauseTrack')}>
            <button type="button" className="icon-btn-play" onClick={onTogglePause}>
              {paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
            </button>
          </Tip>
          <Tip label={t('nextTrack')}>
            <button type="button" className="icon-btn" onClick={onNext} disabled={!canNext}>
              <SkipForward size={20} />
            </button>
          </Tip>
          <Tip label={repeat ? t('repeatOn') : t('repeatOff')}>
            <button
              type="button"
              className={`icon-btn${repeat ? ' active' : ''}`}
              onClick={onToggleRepeat}
              aria-pressed={repeat}
            >
              <Repeat size={16} />
            </button>
          </Tip>
        </div>
        <div className="player-progress-row">
          <span className="player-time">{fmtTime(shownPosition)}</span>
          <Tip label={t('tipSeek')}>
            <input
              type="range"
              className="player-slider"
              min={0}
              max={max}
              step={0.1}
              value={Math.min(shownPosition, max)}
              style={{ background: `linear-gradient(to right, var(--accent-color) ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)` }}
              onMouseDown={() => { seekingRef.current = true; }}
              onMouseUp={() => { seekingRef.current = false; }}
              onTouchStart={() => { seekingRef.current = true; }}
              onTouchEnd={() => { seekingRef.current = false; }}
              onChange={handleSeek}
              aria-label={t('tipSeek')}
            />
          </Tip>
          <span className="player-time">{fmtTime(shownDuration)}</span>
        </div>
      </div>

      <div className="player-bar-right">
        <Tip label={t('volume')}>
          <span style={{ display: 'inline-flex', color: 'var(--text-muted)', flexShrink: 0 }}>
            <Volume2 size={18} />
          </span>
        </Tip>
        <Tip label={t('volume')}>
          <input
            type="range"
            className="player-slider player-volume-slider"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            style={{ background: `linear-gradient(to right, var(--accent-color) ${volume * 100}%, rgba(255,255,255,0.2) ${volume * 100}%)` }}
            onChange={handleVolume}
            aria-label={t('volume')}
          />
        </Tip>
      </div>
    </div>
  );
}
