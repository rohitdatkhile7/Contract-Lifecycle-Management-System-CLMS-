import type { Transition, Variants } from 'motion/react';

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const SPRING_SUBTLE: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.7,
};

export const TIMINGS = {
  micro: { duration: 0.12, ease: EASE_OUT } satisfies Transition,
  button: { duration: 0.12, ease: EASE_OUT } satisfies Transition,
  hover: { duration: 0.15, ease: EASE_OUT } satisfies Transition,
  dropdown: { duration: 0.16, ease: EASE_OUT } satisfies Transition,
  tooltip: { duration: 0.14, ease: EASE_OUT } satisfies Transition,
  modal: { duration: 0.2, ease: EASE_OUT } satisfies Transition,
  drawer: { duration: 0.24, ease: EASE_OUT } satisfies Transition,
  page: { duration: 0.19, ease: EASE_OUT } satisfies Transition,
  layout: { duration: 0.24, ease: EASE_IN_OUT } satisfies Transition,
  sidebar: { duration: 0.22, ease: EASE_IN_OUT } satisfies Transition,
  workspace: { duration: 0.28, ease: EASE_IN_OUT } satisfies Transition,
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: TIMINGS.page },
  exit: { opacity: 0, y: -4, transition: { duration: 0.13, ease: EASE_IN } },
};

export const fadeInVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: TIMINGS.hover },
  exit: { opacity: 0, transition: { duration: 0.12, ease: EASE_IN } },
};

export const slideInVariants = {
  up: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0, transition: TIMINGS.page },
    exit: { opacity: 0, y: 4, transition: { duration: 0.12, ease: EASE_IN } },
  } satisfies Variants,
  down: {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0, transition: TIMINGS.page },
    exit: { opacity: 0, y: -4, transition: { duration: 0.12, ease: EASE_IN } },
  } satisfies Variants,
  left: {
    initial: { opacity: 0, x: -16 },
    animate: { opacity: 1, x: 0, transition: TIMINGS.drawer },
    exit: { opacity: 0, x: -16, transition: { duration: 0.15, ease: EASE_IN } },
  } satisfies Variants,
  right: {
    initial: { opacity: 0, x: 16 },
    animate: { opacity: 1, x: 0, transition: TIMINGS.drawer },
    exit: { opacity: 0, x: 16, transition: { duration: 0.15, ease: EASE_IN } },
  } satisfies Variants,
};

export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.16, ease: EASE_OUT } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: EASE_IN } },
};

export const modalPanelVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TIMINGS.modal },
  exit: { opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.14, ease: EASE_IN } },
};

export const drawerVariants: Variants = {
  initial: { opacity: 0, x: 28 },
  animate: { opacity: 1, x: 0, transition: TIMINGS.drawer },
  exit: { opacity: 0, x: 28, transition: { duration: 0.16, ease: EASE_IN } },
};

export const drawerLeftVariants: Variants = {
  initial: { opacity: 0, x: -28 },
  animate: { opacity: 1, x: 0, transition: TIMINGS.drawer },
  exit: { opacity: 0, x: -28, transition: { duration: 0.16, ease: EASE_IN } },
};

export const dropdownVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TIMINGS.dropdown },
  exit: { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12, ease: EASE_IN } },
};

export const tooltipVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 2 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TIMINGS.tooltip },
  exit: { opacity: 0, scale: 0.96, y: 2, transition: { duration: 0.1, ease: EASE_IN } },
};

export const toastVariants: Variants = {
  initial: { opacity: 0, x: 20, scale: 0.96 },
  animate: { opacity: 1, x: 0, scale: 1, transition: TIMINGS.dropdown },
  exit: { opacity: 0, x: 20, scale: 0.96, transition: { duration: 0.14, ease: EASE_IN } },
};

export const expandVariants: Variants = {
  initial: { opacity: 0, height: 0, overflow: 'hidden' },
  animate: { opacity: 1, height: 'auto', overflow: 'hidden', transition: TIMINGS.layout },
  exit: { opacity: 0, height: 0, overflow: 'hidden', transition: { duration: 0.16, ease: EASE_IN } },
};

export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: TIMINGS.hover },
};
