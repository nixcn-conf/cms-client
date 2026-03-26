import { Skeleton } from '@/components/ui/skeleton';

export function AgendaScheduleSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={`item-${i}`} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
