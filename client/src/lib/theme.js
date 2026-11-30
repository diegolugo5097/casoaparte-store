import { useCallback, useEffect, useState } from 'react';

const KEY = 'casoaparte_theme';

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const systemTheme = () =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#0d1016' : '#1E4C9E');
}

/**
 * Tema claro / noche. Recuerda la elección del visitante; si nunca eligió,
 * sigue el modo del sistema operativo.
 */
export function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || read() || systemTheme()
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Si el visitante no ha elegido, seguir los cambios del sistema
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const onChange = event => {
      if (!read()) setTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  /** Cambia el tema con una transición circular que nace donde se hizo clic. */
  const toggle = useCallback(
    event => {
      const next = theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* sin almacenamiento */
      }

      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const commit = () => {
        applyTheme(next);
        setTheme(next);
      };

      if (reduce) return commit();

      if (!document.startViewTransition) {
        const root = document.documentElement;
        root.classList.add('theme-fading');
        commit();
        setTimeout(() => root.classList.remove('theme-fading'), 500);
        return;
      }

      const rect = event?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const y = rect ? rect.top + rect.height / 2 : 0;
      const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

      const transition = document.startViewTransition(commit);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 650, easing: 'cubic-bezier(0.2, 0.75, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        })
        .catch(() => {});
    },
    [theme]
  );

  return { theme, toggle };
}
