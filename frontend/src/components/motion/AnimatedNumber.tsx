import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';
import { EASE_OUT } from '../../design-system/motion';
import { useMotionPreference } from '../../hooks/useMotionPreference';

/**
 * Animates smoothly only when `value` changes (never continuously or randomly).
 * Supports custom formatters (e.g. currency) and enforces tabular numbers.
 */
export function AnimatedNumber({
  value,
  format,
  className = '',
}: {
  value: number;
  format?: (val: number) => string;
  className?: string;
}) {
  const { prefersReducedMotion } = useMotionPreference();
  const prevRef = useRef<number>(value);
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    if (prefersReducedMotion || !Number.isFinite(from) || !Number.isFinite(to)) {
      prevRef.current = to;
      setDisplay(to);
      return;
    }

    const controls = animate(from, to, {
      duration: 0.34,
      ease: EASE_OUT,
      onUpdate: (latest) => setDisplay(latest),
      onComplete: () => {
        prevRef.current = to;
        setDisplay(to);
      },
    });

    return () => {
      controls.stop();
      prevRef.current = to;
    };
  }, [value, prefersReducedMotion]);

  const rounded = Number.isInteger(value) ? Math.round(display) : display;
  const formatted = format ? format(rounded) : String(rounded);

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}
