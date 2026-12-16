import { Skeleton } from './Skeleton';

export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading form"
      className="rounded-xl border border-subtle bg-surface p-6 space-y-5"
    >
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3 w-72" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className={idx === fields - 1 ? 'sm:col-span-2 space-y-1.5' : 'space-y-1.5'}>
            <Skeleton className="h-3 w-28" />
            <Skeleton className={idx === fields - 1 ? 'h-20 w-full rounded-lg' : 'h-9.5 w-full rounded-lg'} />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2 border-t border-subtle pt-4">
        <Skeleton className="h-8.5 w-20 rounded-lg" />
        <Skeleton className="h-8.5 w-32 rounded-lg" />
      </div>
    </div>
  );
}
