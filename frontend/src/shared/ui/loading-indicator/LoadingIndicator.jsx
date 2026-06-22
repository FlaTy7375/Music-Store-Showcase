import './LoadingIndicator.css';

export default function LoadingIndicator({ size = 'md', className = '', ariaLabel }) {
  return (
    <div
      className={`loading-indicator loading-indicator--${size}${className ? ` ${className}` : ''}`}
      role="status"
      aria-live="polite"
      aria-label={ariaLabel || 'Loading'}
    >
      <div className="loading-indicator__visual" aria-hidden="true">
        <span className="loading-indicator__ring" />
        <div className="loading-indicator__bars">
          <span /><span /><span /><span /><span />
        </div>
      </div>
    </div>
  );
}
