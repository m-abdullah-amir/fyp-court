import { useMediaQuery } from './useMediaQuery.js';

/** true when the user asked the OS for reduced motion. */
export function useReducedMotion() {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}
