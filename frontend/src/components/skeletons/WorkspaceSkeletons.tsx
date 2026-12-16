import { AvatarSkeleton, CardSkeleton, Skeleton, TextSkeleton } from './Skeleton';

export function TemplateLibrarySkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading templates" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: cards }).map((_, i) => (
        <CardSkeleton key={i} showAvatar lines={2} footer />
      ))}
    </div>
  );
}

export function ClauseLibrarySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading clause library" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-3 rounded-xl border border-subtle bg-surface p-3 space-y-2 h-fit">
        <Skeleton className="h-3 w-24 mb-2" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-full rounded-lg" />
        ))}
      </div>
      <div className="lg:col-span-5 space-y-3">
        <div className="rounded-xl border border-subtle bg-surface p-3 flex gap-2">
          <Skeleton className="h-8.5 flex-1 rounded-lg" />
          <Skeleton className="h-8.5 w-28 rounded-lg" />
        </div>
        {Array.from({ length: 4 }).map((_, i) => (
          <CardSkeleton key={i} lines={2} />
        ))}
      </div>
      <div className="lg:col-span-4 rounded-xl border border-subtle bg-surface p-5 space-y-4 h-fit">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-52" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </div>
  );
}

export function DraftingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading drafting studio" className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-subtle bg-surface p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-36 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
      </div>
      {/* 3-Panel Authoring Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 xl:col-span-2 rounded-xl border border-subtle bg-surface p-3.5 space-y-3">
          <Skeleton className="h-3 w-20" />
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
        <div className="lg:col-span-9 xl:col-span-6 rounded-xl border border-subtle bg-surface p-6 space-y-4">
          <Skeleton className="h-8 w-full rounded-lg" />
          <div className="mx-auto max-w-2xl rounded-xl border border-subtle bg-app/60 p-8 space-y-4">
            <Skeleton className="h-6 w-2/3 mx-auto" />
            <TextSkeleton lines={5} />
            <TextSkeleton lines={4} />
            <TextSkeleton lines={4} />
          </div>
        </div>
        <div className="lg:col-span-12 xl:col-span-4 rounded-xl border border-subtle bg-surface p-4 space-y-4 h-fit">
          <Skeleton className="h-8 w-full rounded-lg" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function WorkflowSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workflow builder" className="space-y-4">
      <div className="rounded-xl border border-subtle bg-surface p-3.5 flex items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-60" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-subtle bg-surface p-3 space-y-2">
          <Skeleton className="h-3 w-24 mb-2" />
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-full rounded-lg" />
          ))}
        </div>
        <div className="lg:col-span-7 h-[560px] rounded-xl border border-subtle bg-app p-8 flex flex-col items-center justify-center gap-6">
          <div className="flex items-center gap-6">
            <Skeleton className="h-14 w-44 rounded-xl" />
            <Skeleton className="h-0.5 w-10" />
            <Skeleton className="h-14 w-44 rounded-xl" />
          </div>
          <Skeleton className="h-8 w-0.5" />
          <div className="flex items-center gap-6">
            <Skeleton className="h-14 w-44 rounded-xl" />
            <Skeleton className="h-0.5 w-10" />
            <Skeleton className="h-14 w-44 rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-3 rounded-xl border border-subtle bg-surface p-4 space-y-3 h-fit">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading items" className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-subtle bg-surface p-4 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <AvatarSkeleton size="sm" />
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-4 w-16 rounded-md" />
              </div>
              <Skeleton className="h-3 w-72 max-w-full" />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Skeleton className="h-7 w-16 rounded-lg" />
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading notifications" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 rounded-xl border border-subtle bg-surface divide-y divide-subtle">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-4 flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-2.5 w-32" />
            </div>
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-subtle bg-surface p-5 space-y-3 h-fit">
        <Skeleton className="h-4 w-40" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex justify-between items-center">
            <Skeleton className="h-3 w-44" />
            <Skeleton className="h-4 w-8 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
