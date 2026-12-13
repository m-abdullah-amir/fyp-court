import { useEffect } from 'react';
import { SITE } from '../lib/site.js';

/**
 * Sets the browser tab title ("History · FYP Court") while the page is shown. Pages without one
 * (landing, log in, sign up) keep the full title from index.html: "FYP Court: Your FYP idea, on trial."
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    const previous = document.title;
    document.title = `${title} · ${SITE.name}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
