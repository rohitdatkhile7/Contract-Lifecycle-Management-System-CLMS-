import { ContractPriority, ContractStatus, ConfidentialityLevel } from '../types';

export function formatCurrency(value: string | number | null | undefined, currency = 'USD'): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000));
}

export const STATUS_STYLE: Record<
  ContractStatus,
  { label: string; badgeClass: string }
> = {
  DRAFT: { label: 'Draft', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  PENDING_REVIEW: { label: 'Pending Review', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  UNDER_REVIEW: { label: 'Under Review', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  APPROVED: { label: 'Approved', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ACTIVE: { label: 'Active', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EXPIRED: { label: 'Expired', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  TERMINATED: { label: 'Terminated', badgeClass: 'bg-red-50 text-red-700 border-red-200' },
  ARCHIVED: { label: 'Archived', badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
};

export const PRIORITY_STYLE: Record<ContractPriority, string> = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-blue-50 text-blue-700',
  HIGH: 'bg-orange-50 text-orange-700',
  CRITICAL: 'bg-rose-100 text-rose-800',
};

export const CONFIDENTIALITY_STYLE: Record<ConfidentialityLevel, string> = {
  PUBLIC: 'bg-emerald-50 text-emerald-700',
  INTERNAL: 'bg-slate-100 text-slate-700',
  CONFIDENTIAL: 'bg-amber-50 text-amber-800',
  RESTRICTED: 'bg-rose-50 text-rose-800',
};

export const ALLOWED_STATUS_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'UNDER_REVIEW', 'ACTIVE', 'ARCHIVED'],
  PENDING_REVIEW: ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'ARCHIVED'],
  UNDER_REVIEW: ['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'ARCHIVED'],
  APPROVED: ['ACTIVE', 'UNDER_REVIEW', 'TERMINATED', 'ARCHIVED'],
  ACTIVE: ['EXPIRED', 'TERMINATED', 'ARCHIVED'],
  EXPIRED: ['ACTIVE', 'ARCHIVED'],
  TERMINATED: ['ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};
