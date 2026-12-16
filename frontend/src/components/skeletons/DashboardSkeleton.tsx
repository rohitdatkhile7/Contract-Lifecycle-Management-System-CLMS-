import { Skeleton } from './Skeleton';
import { TableSkeleton } from './TableSkeleton';

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard overview" className="space-y-6">
      {/* Header Placeholder */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8.5 w-28 rounded-lg" />
          <Skeleton className="h-8.5 w-24 rounded-lg" />
          <Skeleton className="h-8.5 w-28 rounded-lg" />
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-subtle bg-surface p-5 flex items-start justify-between gap-3"
          >
            <div className="space-y-2.5 flex-1">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-2.5 w-40" />
            </div>
            <Skeleton rounded="rounded-lg" className="h-9 w-9 shrink-0" />
          </div>
        ))}
      </div>

      {/* 4 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-subtle bg-surface p-5 space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-64" />
            </div>
            <div className="h-52 flex items-end gap-3 pt-4 px-2">
              {[45, 78, 60, 90, 52, 68].map((pct, barIdx) => (
                <div
                  key={barIdx}
                  className="flex-1 skeleton-shimmer rounded-t-md"
                  style={{ height: `${pct}%` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 3 Operational Feed Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-subtle bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-14" />
            </div>
            <div className="divide-y divide-subtle">
              {Array.from({ length: 4 }).map((_, r) => (
                <div key={r} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Recent Contracts + Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <TableSkeleton rows={4} columns={4} />
        </div>
        <div className="rounded-xl border border-subtle bg-surface p-5 space-y-3">
          <Skeleton className="h-4 w-32" />
          {Array.from({ length: 5 }).map((_, r) => (
            <div key={r} className="py-2 flex items-center justify-between gap-2">
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-40" />
              </div>
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
