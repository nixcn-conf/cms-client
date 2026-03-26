import { Skeleton } from '@/components/ui/skeleton';

export function AgendaSubmitDialogSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-10 w-24 self-end" />
    </div>
  );
}
