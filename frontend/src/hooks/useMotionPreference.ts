import { useReducedMotion } from 'motion/react';

/**
 * Returns whether the user prefers reduced motion via OS accessibility preferences.
 */
export function useMotionPreference(): { prefersReducedMotion: boolean } {
  const reduced = useReducedMotion();
  return { prefersReducedMotion: Boolean(reduced) };
}
