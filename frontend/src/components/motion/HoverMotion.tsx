import React from 'react';
import { motion } from 'motion/react';
import { TIMINGS } from '../../design-system/motion';

export function HoverMotion({
  children,
  interactive = true,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  if (!interactive) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      whileHover={{ y: -1 }}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      transition={TIMINGS.hover}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}
