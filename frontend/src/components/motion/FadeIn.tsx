import React from 'react';
import { motion } from 'motion/react';
import { TIMINGS, fadeInVariants } from '../../design-system/motion';

export function FadeIn({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      variants={fadeInVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ ...TIMINGS.hover, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
