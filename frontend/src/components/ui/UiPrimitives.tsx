import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { dismissToast } from '../../store/slices/uiSlice';
import { PaginationMeta } from '../../types';
import {
  TIMINGS,
  drawerVariants,
  modalBackdropVariants,
  modalPanelVariants,
  toastVariants,
} from '../../design-system/motion';
import { ButtonLoader } from '../loaders';
import { TableSkeleton } from '../skeletons';

function useOverlayBehavior(open: boolean, onClose: () => void, lockDisabled = false) {
  useEffect(() => {
    if (!open || lockDisabled) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, lockDisabled]);
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  loading,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const variants = {
    primary: 'bg-accent text-white hover:bg-accent-hover border-transparent',
    secondary: 'bg-elevated text-primary hover:bg-hover border-strong',
    outline: 'bg-surface text-primary border-strong hover:bg-hover',
    danger: 'bg-danger text-white hover:opacity-90 border-transparent',
    ghost: 'bg-transparent text-secondary hover:bg-hover hover:text-primary border-transparent',
  };
  const sizes = {
    sm: 'h-7 px-2.5 text-xs',
    md: 'h-8.5 px-3.5 text-xs sm:text-sm',
    lg: 'h-10 px-4 text-sm',
  };

  return (
    <motion.button
      whileTap={disabled || loading ? undefined : { scale: 0.98 }}
      transition={TIMINGS.button}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`}
      {...(props as any)}
    >
      {loading && <ButtonLoader />}
      {children}
    </motion.button>
  );
}

export function Card({
  children,
  className = '',
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border border-subtle bg-surface transition-colors duration-150 ${
        hover ? 'hover:border-strong hover:bg-elevated/40' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1">
      <div>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-primary">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
  trend,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon: React.ReactNode;
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  trend?: string;
}) {
  const toneCls = {
    accent: 'bg-accent-soft text-accent',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
    info: 'bg-info-soft text-info',
    neutral: 'bg-elevated text-secondary',
  };

  return (
    <Card hover className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-secondary truncate">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-primary tabular-nums">
            {value}
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted">
            {trend && <span className="font-medium text-secondary">{trend}</span>}
            {sub && <span className="truncate">{sub}</span>}
          </div>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${toneCls[tone]}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function Badge({
  children,
  className = 'bg-elevated text-secondary border-subtle',
  dotClass,
}: {
  children: React.ReactNode;
  className?: string;
  dotClass?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors duration-150 ${className}`}
    >
      {dotClass && <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />}
      {children}
    </span>
  );
}

export function Stepper({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: string[];
  currentStep: number;
  onStepClick?: (idx: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2">
      {steps.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <React.Fragment key={label}>
            <button
              type="button"
              disabled={!onStepClick || idx > currentStep}
              onClick={() => onStepClick?.(idx)}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent-soft text-accent border border-accent/30'
                  : done
                    ? 'bg-success-soft text-success cursor-pointer'
                    : 'bg-elevated text-muted'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-white'
                    : done
                      ? 'bg-success text-white'
                      : 'bg-surface text-muted'
                }`}
              >
                {done ? <Check className="h-2.5 w-2.5" /> : idx + 1}
              </span>
              {label}
            </button>
            {idx < steps.length - 1 && <span className="h-px w-4 bg-subtle shrink-0" />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TIMINGS.hover}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-strong bg-surface px-6 py-14 text-center"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-elevated text-secondary">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-primary">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return <TableSkeleton rows={rows} columns={5} />;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useOverlayBehavior(open, onClose);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdropVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl border border-strong bg-surface shadow-2xl`}
          >
            <div className="flex items-start justify-between border-b border-subtle px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-primary">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-secondary">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg p-1 text-secondary hover:bg-hover hover:text-primary cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useOverlayBehavior(open, onClose);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdropVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
        >
          <motion.div
            variants={drawerVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="h-full w-full max-w-lg flex flex-col border-l border-strong bg-surface shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-subtle px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-primary">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-secondary">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                aria-label="Close drawer"
                className="rounded-lg p-1 text-secondary hover:bg-hover hover:text-primary cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}) {
  useOverlayBehavior(open, onClose, loading);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdropVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={loading ? undefined : onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            className="w-full max-w-md rounded-xl border border-strong bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  variant === 'danger' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'
                }`}
              >
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-primary">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-secondary">{description}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button
                variant={variant === 'danger' ? 'danger' : 'primary'}
                onClick={onConfirm}
                loading={loading}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PaginationBar({
  meta,
  onPageChange,
}: {
  meta?: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.total === 0) return null;
  const start = (meta.page - 1) * meta.limit + 1;
  const end = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex items-center justify-between border-t border-subtle px-4 py-3 text-xs text-secondary tabular-nums">
      <span>
        Showing <strong className="font-semibold text-primary">{start}</strong>–
        <strong className="font-semibold text-primary">{end}</strong> of{' '}
        <strong className="font-semibold text-primary">{meta.total}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </Button>
        <span className="px-2 font-medium text-primary">
          {meta.page} / {meta.totalPages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) => setTimeout(() => dispatch(dismissToast(t.id)), 4800));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            variants={toastVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-strong bg-elevated p-3.5 shadow-xl"
          >
            {t.type === 'success' && (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-success mt-0.5" />
            )}
            {t.type === 'error' && (
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-danger mt-0.5" />
            )}
            {t.type === 'warning' && (
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-warning mt-0.5" />
            )}
            {t.type === 'info' && <Info className="h-4.5 w-4.5 shrink-0 text-info mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-primary">{t.title}</p>
              {t.description && <p className="mt-0.5 text-[11px] text-secondary">{t.description}</p>}
              {t.actionPath && t.actionLabel && (
                <Link
                  to={t.actionPath}
                  onClick={() => dispatch(dismissToast(t.id))}
                  className="mt-1 inline-block text-[11px] font-medium text-accent hover:underline"
                >
                  {t.actionLabel} →
                </Link>
              )}
            </div>
            <button
              onClick={() => dispatch(dismissToast(t.id))}
              aria-label="Dismiss notification"
              className="text-muted hover:text-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
