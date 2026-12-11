import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

/*
 * Four schemes. 'pink' is the :root default and carries no class; the rest
 * are a class on <html>. Every theme defines exactly three roles in App.css:
 *   --color-ground  the page
 *   --color-ink     all text and chrome
 *   --color-art     halftones, ASCII, hand-drawn marks
 * Two-colour themes (pink, dark, blue) set art = ink. Coral is the one
 * three-colour theme, where art is its own colour.
 */
const THEMES = ['pink', 'dark', 'blue', 'coral'];
const THEME_CLASSES = ['dark', 'blue', 'coral'];
const THEME_META = {
  pink: '#ffb0c8',
  dark: '#121212',
  blue: '#ecf6fe',
  coral: '#ffccc9',
};
/*
 * A first visit opens on blue, with the field off. Both are only saved once
 * the visitor changes them, so the defaults can move later without being
 * pinned in place for everyone who has already been here. (The v3/v1 keys
 * were written on every load, which is why the keys moved on.)
 *
 * index.html applies the stored theme before first paint with the same key
 * and default; keep the two in step.
 */
const STORAGE_KEY = 'theme.v4';
const DEFAULT_THEME = 'blue';

// Field (halftone background) on/off.
const FIELD_KEY = 'field.v2';

function initialTheme() {
  const stored = localStorage.getItem(STORAGE_KEY);
  return THEMES.includes(stored) ? stored : DEFAULT_THEME;
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [fieldOn, setFieldOn] = useState(() => localStorage.getItem(FIELD_KEY) === 'on');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(...THEME_CLASSES);
    if (theme !== 'pink') root.classList.add(theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_META[theme]);
  }, [theme]);

  const cycleTheme = () => {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    localStorage.setItem(STORAGE_KEY, next);
    setTheme(next);
  };
  const toggleField = () => {
    localStorage.setItem(FIELD_KEY, fieldOn ? 'off' : 'on');
    setFieldOn(!fieldOn);
  };

  return (
    <ThemeContext.Provider value={{ theme, cycleTheme, fieldOn, toggleField }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
