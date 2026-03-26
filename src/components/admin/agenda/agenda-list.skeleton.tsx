import { Skeleton } from '@/components/ui/skeleton';

export function AgendaListSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <Skeleton className="h-8 w-40" />
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={`row-${i}`} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
