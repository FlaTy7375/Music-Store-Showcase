import { useState } from 'react';

export default function ImageWithLoader({ src, alt, className, fallbackSrc }) {
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState(src);

  const handleError = () => {
    if (fallbackSrc && current !== fallbackSrc) {
      setCurrent(fallbackSrc);
      setLoaded(false);
    }
  };

  return (
    <div className={`img-loader-container ${className || ''}`} style={{ position: 'relative', width: '100%', height: '100%', minHeight: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
      {!loaded && (
        <div className="spinner" style={{
          width: '30px', height: '30px',
          border: '3px solid rgba(255,255,255,0.2)',
          borderTopColor: '#3b82f6',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          position: 'absolute'
        }} />
      )}
      <img
        src={current}
        alt={alt}
        loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: loaded ? 1 : 0, transition: 'opacity 0.3s ease', borderRadius: '8px', display: 'block' }}
        onLoad={() => setLoaded(true)}
        onError={handleError}
      />
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
