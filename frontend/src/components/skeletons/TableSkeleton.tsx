import { AvatarSkeleton, Skeleton } from './Skeleton';

export function TableSkeleton({
  rows = 6,
  columns = 6,
  showAvatar = false,
  showActions = false,
}: {
  rows?: number;
  columns?: number;
  showAvatar?: boolean;
  showActions?: boolean;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table data"
      className="rounded-xl border border-subtle bg-surface overflow-hidden"
    >
      {/* Header placeholder */}
      <div className="border-b border-subtle bg-elevated/60 px-4 py-3 flex items-center gap-4">
        {Array.from({ length: columns }).map((_, c) => (
          <Skeleton
            key={c}
            className={`h-3 ${c === 0 ? 'w-20' : c === 1 ? 'flex-1 max-w-[200px]' : 'w-24'}`}
          />
        ))}
        {showActions && <Skeleton className="ml-auto h-3 w-16" />}
      </div>

      {/* Rows */}
      <div className="divide-y divide-subtle">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="px-4 py-3 flex items-center gap-4">
            {showAvatar && <AvatarSkeleton size="sm" />}
            {Array.from({ length: columns }).map((_, c) => (
              <div
                key={c}
                className={c === 1 ? 'flex-1 min-w-[140px] space-y-1.5' : 'w-24 shrink-0'}
              >
                <Skeleton className={`h-3.5 ${c === 0 ? 'w-20' : c === 1 ? 'w-4/5' : 'w-full'}`} />
              </div>
            ))}
            <Skeleton className="h-5 w-16 rounded-md shrink-0" />
            {showActions && <Skeleton className="ml-auto h-6 w-14 rounded-md shrink-0" />}
          </div>
        ))}
      </div>
    </div>
  );
}
