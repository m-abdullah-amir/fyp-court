import { useEffect } from 'react';

/**
 * Marks <html data-tab-hidden="true"> while the tab is hidden, so animations.css
 * can pause every infinite CSS animation (saves battery, keeps the main thread free).
 */
export function usePageVisibility() {
  useEffect(() => {
    const update = () => {
      document.documentElement.dataset.tabHidden = String(document.hidden);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
}
