import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';

const THEME_STORAGE_KEY = 'pose_theme';

const ThemeContext = createContext({
  theme: 'dark',
  isDark: true,
  setTheme: () => {},
  toggleTheme: () => {},
});

function readStoredTheme() {
  try {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

function getSystemTheme() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function persistTheme(nextTheme) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    }
  } catch {
    // Ignore storage access errors
  }
}

function applyThemeToDom(nextTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', nextTheme);
  root.classList.toggle('dark', nextTheme === 'dark');
  root.classList.toggle('light', nextTheme === 'light');
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
}

function resolveOrigin(origin) {
  const fallbackX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
  const fallbackY = typeof window !== 'undefined' ? window.innerHeight / 2 : 0;
  if (!origin || typeof origin !== 'object') {
    return { x: fallbackX, y: fallbackY };
  }
  if (typeof origin.x === 'number' && typeof origin.y === 'number') {
    return { x: origin.x, y: origin.y };
  }
  if (typeof origin.clientX === 'number' && typeof origin.clientY === 'number') {
    return { x: origin.clientX, y: origin.clientY };
  }
  return { x: fallbackX, y: fallbackY };
}

function runFallbackRipple(nextTheme, x, y, maxRadius) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme-fallback-transition', 'true');

  const overlay = document.createElement('div');
  overlay.className = 'theme-ripple-fallback';
  overlay.setAttribute('data-ripple-target', nextTheme);
  overlay.style.setProperty('--ripple-x', `${x}px`);
  overlay.style.setProperty('--ripple-y', `${y}px`);
  overlay.style.setProperty('--ripple-r', `${maxRadius}px`);
  document.body.appendChild(overlay);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    root.removeAttribute('data-theme-fallback-transition');
    if (overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
  };

  overlay.addEventListener('animationend', cleanup, { once: true });
  window.setTimeout(cleanup, 600);
}

export function ThemeProvider({ children }) {
  const initialStored = readStoredTheme();
  const hasManualPreferenceRef = useRef(Boolean(initialStored));
  const [theme, setThemeState] = useState(
    () => initialStored || getSystemTheme()
  );
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (event) => {
      if (hasManualPreferenceRef.current) return;
      setThemeState(event.matches ? 'dark' : 'light');
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemChange);
      return () => mediaQuery.removeEventListener('change', handleSystemChange);
    }
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleSystemChange);
      return () => mediaQuery.removeListener(handleSystemChange);
    }
    return undefined;
  }, []);

  const applyThemeTransition = useCallback((nextTheme, origin) => {
    const resolved = nextTheme === 'light' ? 'light' : 'dark';
    hasManualPreferenceRef.current = true;
    persistTheme(resolved);

    if (
      typeof document === 'undefined' ||
      typeof window === 'undefined' ||
      prefersReducedMotion()
    ) {
      applyThemeToDom(resolved);
      setThemeState(resolved);
      return;
    }

    const { x, y } = resolveOrigin(origin);
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    if (typeof document.startViewTransition === 'function') {
      const root = document.documentElement;
      root.setAttribute('data-theme-transitioning', 'true');
      try {
        const transition = document.startViewTransition(() => {
          applyThemeToDom(resolved);
          flushSync(() => {
            setThemeState(resolved);
          });
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${maxRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Ignore interrupted view transitions on rapid toggles
          });

        transition.finished.finally(() => {
          root.removeAttribute('data-theme-transitioning');
        });
        return;
      } catch {
        root.removeAttribute('data-theme-transitioning');
      }
    }

    applyThemeToDom(resolved);
    setThemeState(resolved);
    runFallbackRipple(resolved, x, y, maxRadius);
  }, []);

  const setTheme = useCallback(
    (nextTheme, origin) => {
      applyThemeTransition(nextTheme, origin);
    },
    [applyThemeTransition]
  );

  const toggleTheme = useCallback(
    (origin) => {
      const next = themeRef.current === 'dark' ? 'light' : 'dark';
      applyThemeTransition(next, origin);
    },
    [applyThemeTransition]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
