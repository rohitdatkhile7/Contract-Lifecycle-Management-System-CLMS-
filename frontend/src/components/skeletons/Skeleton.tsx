export function Skeleton({
  className = '',
  rounded = 'rounded-md',
}: {
  className?: string;
  rounded?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer ${rounded} ${className}`}
    />
  );
}

export function TextSkeleton({
  lines = 2,
  className = '',
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={`h-3 ${idx === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'}`}
        />
      ))}
    </div>
  );
}

export function AvatarSkeleton({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-11 w-11',
  }[size];
  return <Skeleton rounded="rounded-full" className={`${dim} shrink-0`} />;
}

export function CardSkeleton({
  lines = 2,
  showAvatar = false,
  footer = false,
}: {
  lines?: number;
  showAvatar?: boolean;
  footer?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl border border-subtle bg-surface p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {showAvatar && <Skeleton rounded="rounded-lg" className="h-9 w-9 shrink-0" />}
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
        <Skeleton className="h-5 w-16" />
      </div>
      <TextSkeleton lines={lines} />
      {footer && (
        <div className="flex items-center justify-between border-t border-subtle pt-3">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
      )}
    </div>
  );
}
