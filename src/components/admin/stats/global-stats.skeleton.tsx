import { Skeleton } from '@/components/ui/skeleton';

export function GlobalStatsSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 lg:p-6">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-48" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
