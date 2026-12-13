import { useLayoutEffect } from 'react';

/**
 * Draws the current page in "Courtyard after dark" (sets <html data-theme="night"> while mounted).
 * index.html sets the same attribute before the first paint on the landing page, so it never flashes.
 */
export function useNightTheme() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = 'night';
    return () => {
      delete root.dataset.theme;
    };
  }, []);
}
