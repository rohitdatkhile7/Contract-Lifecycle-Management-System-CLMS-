import React from 'react';
import { motion } from 'motion/react';
import { pageVariants } from '../../design-system/motion';

export function PageTransition({
  children,
  routeKey,
  className = '',
}: {
  children: React.ReactNode;
  routeKey?: string;
  className?: string;
}) {
  return (
    <motion.div
      key={routeKey}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}
