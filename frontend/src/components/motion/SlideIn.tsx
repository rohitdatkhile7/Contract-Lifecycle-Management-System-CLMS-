import React from 'react';
import { motion } from 'motion/react';
import { slideInVariants } from '../../design-system/motion';

export function SlideIn({
  children,
  direction = 'up',
  className = '',
}: {
  children: React.ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right';
  className?: string;
}) {
  return (
    <motion.div
      variants={slideInVariants[direction]}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}
