import { Skeleton } from '@/components/ui/skeleton';

export function AgendaMyListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={`item-${i}`} className="h-20 w-full rounded-xl" />
      ))}
    </div>
  );
}
