import { useCallback, useRef } from 'react';

let observer = null;

function getObserver() {
  if (observer) return observer;
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;

  observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  return observer;
}

/** Devuelve un ref que agrega la clase .is-visible cuando el elemento entra en pantalla. */
export function useReveal() {
  const current = useRef(null);

  return useCallback(node => {
    const obs = getObserver();
    if (current.current && obs) obs.unobserve(current.current);
    current.current = node;
    if (!node) return;
    if (!obs) node.classList.add('is-visible');
    else obs.observe(node);
  }, []);
}

/**
 * Envuelve contenido para que aparezca con animación al hacer scroll.
 * variant: "up" (por defecto), "left", "right", "scale".
 */
export function Reveal({ as: Tag = 'div', variant = 'up', delay = 0, className = '', style, children, ...rest }) {
  const ref = useReveal();
  return (
    <Tag
      ref={ref}
      data-reveal={variant}
      className={className}
      style={{ ...style, '--reveal-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
