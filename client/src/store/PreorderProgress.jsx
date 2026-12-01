import { useReveal } from '../lib/reveal.jsx';

/**
 * Barra de carga de la pre-venta: la mascota avanza sobre la barra según
 * las reservas y celebra cuando la carga está completa.
 */
export default function PreorderProgress({ info, avatar, size = 'card' }) {
  const ref = useReveal();
  if (!info) return null;

  const goal = info.goal || 0;
  const pct = goal ? Math.min(100, Math.round((info.reserved / goal) * 100)) : 0;
  const left = Math.max(0, goal - info.reserved);
  const full = goal > 0 && info.reserved >= goal;

  return (
    <div
      ref={ref}
      className={`preorder-progress preorder-${size}${full ? ' is-full' : ''}`}
      style={{ '--pct': `${pct}%` }}
    >
      {size !== 'mini' && (
        <div className="preorder-head">
          <span className="preorder-label">{full ? '¡Carga completa!' : 'Cargando pre-venta'}</span>
          {goal > 0 && <span className="preorder-pct">{pct}%</span>}
        </div>
      )}

      <div className="preorder-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="preorder-fill" />
        <div className="preorder-runner">
          {avatar ? <img src={avatar} alt="" /> : <span>🐱</span>}
          {full && (
            <span className="preorder-confetti" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
        </div>
        <span className="preorder-goal-flag" aria-hidden="true">
          {full ? '🏁' : '📦'}
        </span>
      </div>

      <div className="preorder-meta">
        {goal > 0 ? (
          full ? (
            <span>
              {info.reserved} reservas · {info.closeWhenFull ? 'cupos completos' : '¡aún puedes reservar!'}
            </span>
          ) : (
            <span>
              <b>{info.reserved}</b> de {goal} reservas · {left === 1 ? 'falta 1' : `faltan ${left}`}
            </span>
          )
        ) : (
          <span>
            <b>{info.reserved}</b> reservas
          </span>
        )}
        {size !== 'mini' && info.eta && <span className="preorder-eta">Llegada estimada: {info.eta}</span>}
      </div>
    </div>
  );
}
