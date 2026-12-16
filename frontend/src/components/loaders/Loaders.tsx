import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fadeInVariants, TIMINGS } from '../../design-system/motion';

export function ButtonLoader({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

export function InlineLoader({ label = 'Loading...' }: { label?: string }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-xs font-medium text-secondary"
    >
      <ButtonLoader className="h-3 w-3 text-accent" />
      <span>{label}</span>
    </span>
  );
}

export function ProgressLoader({
  progress,
  label,
}: {
  /** Percentage 0-100 when real progress exists (e.g. XHR upload); omit for indeterminate processing state */
  progress?: number | null;
  label?: string;
}) {
  const isDeterminate = typeof progress === 'number' && Number.isFinite(progress);
  const clamped = isDeterminate ? Math.max(0, Math.min(100, Math.round(progress!))) : 0;

  return (
    <div role="progressbar" aria-valuenow={isDeterminate ? clamped : undefined} className="space-y-1.5">
      {(label || isDeterminate) && (
        <div className="flex items-center justify-between text-[11px] font-medium text-secondary">
          <span>{label || 'Processing...'}</span>
          {isDeterminate && <span className="tabular-nums text-primary">{clamped}%</span>}
        </div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
        {isDeterminate ? (
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${clamped}%` }}
            transition={TIMINGS.micro}
            className="h-full rounded-full bg-accent"
          />
        ) : (
          <div className="h-full w-2/5 rounded-full bg-accent skeleton-shimmer" />
        )}
      </div>
    </div>
  );
}

/**
 * Non-destructive refresh wrapper: keeps previously loaded table/panel visible
 * while displaying a subtle top progress indicator during filter/page updates.
 */
export function LoadingOverlay({
  loading,
  children,
  className = '',
}: {
  loading: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <AnimatePresence>
        {loading && (
          <motion.div
            variants={fadeInVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden rounded-t-xl bg-accent-soft"
          >
            <div className="h-full w-1/2 bg-accent skeleton-shimmer" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className={loading ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'}>
        {children}
      </div>
    </div>
  );
}

export function PageLoader({ message = 'Loading workspace...' }: { message?: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent font-semibold text-xs">
        VC
      </div>
      <InlineLoader label={message} />
    </div>
  );
}
