import { useState } from 'react';

const LABELS = ['', 'Malo', 'Regular', 'Bueno', 'Muy bueno', '¡Excelente!'];

const Star = ({ fill = 1, size }) => {
  const id = `g${Math.round(fill * 100)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${fill * 100}%`} stopColor="#f5a524" />
          <stop offset={`${fill * 100}%`} stopColor="var(--star-empty, #dfe3e8)" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8L12 2.6z"
      />
    </svg>
  );
};

/** Estrellas de solo lectura; acepta medias (4.4 → 4 llenas y una al 40%). */
export function Stars({ value = 0, size = 16, className = '' }) {
  return (
    <span className={`stars ${className}`} aria-label={`${value} de 5 estrellas`} role="img">
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={size} fill={Math.max(0, Math.min(1, value - (n - 1)))} />
      ))}
    </span>
  );
}

/** Selector de estrellas para el formulario de reseña. */
export function StarInput({ value, onChange, size = 34 }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="star-input">
      <div className="star-input-row" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Calificación">
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
            className={`star-btn${n <= shown ? ' on' : ''}${n === value ? ' picked' : ''}`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(n)}
          >
            <Star size={size} fill={n <= shown ? 1 : 0} />
          </button>
        ))}
      </div>
      <span className="star-input-label">{LABELS[shown] || 'Toca una estrella'}</span>
    </div>
  );
}
