import React from 'react';
import { AnimatePresence } from 'motion/react';

export function AnimatedPresence({
  children,
  mode = 'sync',
  initial = true,
}: {
  children: React.ReactNode;
  mode?: 'sync' | 'wait' | 'popLayout';
  initial?: boolean;
}) {
  return (
    <AnimatePresence mode={mode} initial={initial}>
      {children}
    </AnimatePresence>
  );
}
