import ImageWithLoader from '../../../shared/ui/image-with-loader/ImageWithLoader';
import { coverUrl } from '../lib/coverUrl';
import './CoverArt.css';

export default function CoverArt({ song, className = '' }) {
  const src = coverUrl(song, { withText: true });
  return (
    <div className={`cover-art${className ? ` ${className}` : ''}`}>
      <ImageWithLoader key={src} src={src} alt={`${song.title} — ${song.artist}`} />
    </div>
  );
}
