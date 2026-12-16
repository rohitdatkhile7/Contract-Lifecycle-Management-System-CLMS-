import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import {
  SPRING_SUBTLE,
  TIMINGS,
  expandVariants,
  tooltipVariants,
} from '../../design-system/motion';

export interface TabOption<T extends string> {
  key: T;
  label: string;
  count?: number;
}

export function AnimatedTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  layoutId = 'tabs-indicator',
  variant = 'underline',
  fullWidth = false,
  className = '',
}: {
  tabs: Array<TabOption<T>>;
  activeTab: T;
  onChange: (key: T) => void;
  layoutId?: string;
  variant?: 'underline' | 'pill';
  fullWidth?: boolean;
  className?: string;
}) {
  if (variant === 'pill') {
    return (
      <div
        role="tablist"
        className={`${fullWidth ? 'flex w-full' : 'inline-flex'} items-center gap-1 rounded-lg bg-elevated p-1 text-xs font-medium ${className}`}
      >
        {tabs.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={`relative rounded-md px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                fullWidth ? 'flex-1 text-center' : ''
              } ${active ? 'text-primary font-semibold' : 'text-secondary hover:text-primary'}`}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={SPRING_SUBTLE}
                  className="absolute inset-0 rounded-md bg-surface shadow-2xs border border-subtle"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {tab.label}
                {typeof tab.count === 'number' && (
                  <span className="text-[10px] text-muted tabular-nums">({tab.count})</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`border-b border-subtle flex gap-5 overflow-x-auto text-xs sm:text-sm font-medium ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.key === activeTab;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`relative pb-2.5 whitespace-nowrap transition-colors cursor-pointer ${
              active ? 'text-primary' : 'text-secondary hover:text-primary'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {tab.label}
              {typeof tab.count === 'number' && (
                <span className="text-[11px] text-muted tabular-nums">({tab.count})</span>
              )}
            </span>
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SUBTLE}
                className="absolute left-0 right-0 -bottom-px h-0.5 rounded-full bg-accent"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ExpandableSection({
  open,
  children,
  className = '',
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          variants={expandVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className={className}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Tooltip({
  content,
  children,
  side = 'top',
  disabled = false,
}: {
  content: string;
  children: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (disabled || !content) return <>{children}</>;

  const show = () => {
    timerRef.current = window.setTimeout(() => setVisible(true), 220);
  };
  const hide = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setVisible(false);
  };

  const posCls = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  }[side];

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      <AnimatePresence>
        {visible && (
          <motion.span
            role="tooltip"
            variants={tooltipVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-strong bg-elevated px-2 py-1 text-[11px] font-medium text-primary shadow-lg ${posCls}`}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed`}
    >
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 ${
          checked
            ? 'border-accent bg-accent'
            : 'border-strong bg-elevated'
        }`}
      >
        <motion.span
          layout
          transition={TIMINGS.micro}
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs ${
            checked ? 'ml-4.5' : 'ml-0.5'
          }`}
        />
      </span>
      {label && <span className="text-primary">{label}</span>}
    </button>
  );
}

export function AnimatedCheckbox({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-xs sm:text-sm text-primary cursor-pointer disabled:opacity-45"
    >
      <motion.span
        animate={{
          backgroundColor: checked ? 'var(--accent-primary)' : 'var(--bg-input)',
          borderColor: checked ? 'var(--accent-primary)' : 'var(--border-strong)',
        }}
        transition={TIMINGS.micro}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
      >
        <AnimatePresence initial={false}>
          {checked && (
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={TIMINGS.micro}
            >
              <Check className="h-3 w-3 text-white" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
      {label && <span>{label}</span>}
    </button>
  );
}
