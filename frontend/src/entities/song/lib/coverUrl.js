import { COVER_CACHE_VERSION } from '../../../shared/config/coverVersion';
import { API } from '../../../shared/config/api';

export function coverUrl(song, { withText = true } = {}) {
  const params = new URLSearchParams({
    genre: song.genreKey || 'Pop',
    v: String(COVER_CACHE_VERSION)
  });
  if (withText) {
    if (song.title) params.set('title', song.title);
    if (song.artist) params.set('artist', song.artist);
  }
  return `${API}/covers/${encodeURIComponent(song.id)}?${params.toString()}`;
}
