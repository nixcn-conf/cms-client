import { Skeleton } from '@/components/ui/skeleton';

export function EventStatsSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <Skeleton className="h-8 w-40" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={`card-${i}`} className="h-24 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
