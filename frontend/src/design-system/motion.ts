import type { Transition, Variants } from 'motion/react';

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const TIMINGS = {
  button: { duration: 0.12, ease: EASE_OUT } satisfies Transition,
  hover: { duration: 0.15, ease: EASE_OUT } satisfies Transition,
  dropdown: { duration: 0.16, ease: EASE_OUT } satisfies Transition,
  modal: { duration: 0.2, ease: EASE_OUT } satisfies Transition,
  page: { duration: 0.18, ease: EASE_OUT } satisfies Transition,
  sidebar: { duration: 0.22, ease: EASE_OUT } satisfies Transition,
  drawer: { duration: 0.24, ease: EASE_OUT } satisfies Transition,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: TIMINGS.page },
  exit: { opacity: 0, y: -4, transition: { duration: 0.12 } },
};

export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.16 } },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};

export const modalPanelVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TIMINGS.modal },
  exit: { opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.14 } },
};

export const drawerVariants: Variants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: TIMINGS.drawer },
  exit: { opacity: 0, x: 24, transition: { duration: 0.16 } },
};

export const dropdownVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TIMINGS.dropdown },
  exit: { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } },
};

export const toastVariants: Variants = {
  initial: { opacity: 0, x: 20, scale: 0.96 },
  animate: { opacity: 1, x: 0, scale: 1, transition: TIMINGS.dropdown },
  exit: { opacity: 0, x: 20, scale: 0.96, transition: { duration: 0.14 } },
};

export const expandVariants: Variants = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto', transition: TIMINGS.dropdown },
  exit: { opacity: 0, height: 0, transition: { duration: 0.14 } },
};
