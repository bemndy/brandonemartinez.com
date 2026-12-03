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
const STORAGE_KEY = 'theme.v3';

// Field (halftone background) on/off.
const FIELD_KEY = 'field.v1';

function initialTheme() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (THEMES.includes(stored)) return stored;
  // Carry over the one v2 theme that still exists.
  if (localStorage.getItem('theme.v2') === 'dark') return 'dark';
  return 'pink';
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [fieldOn, setFieldOn] = useState(() => localStorage.getItem(FIELD_KEY) !== 'off');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(...THEME_CLASSES);
    if (theme !== 'pink') root.classList.add(theme);
    localStorage.setItem(STORAGE_KEY, theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_META[theme]);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(FIELD_KEY, fieldOn ? 'on' : 'off');
  }, [fieldOn]);

  const cycleTheme = () =>
    setTheme(prev => THEMES[(THEMES.indexOf(prev) + 1) % THEMES.length]);
  const toggleField = () => setFieldOn(on => !on);

  return (
    <ThemeContext.Provider value={{ theme, cycleTheme, fieldOn, toggleField }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
