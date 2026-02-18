import { EventCardSkeleton } from '../event-card.skeleton';

export function EventGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <EventCardSkeleton key={i} />
      ))}
    </div>
  );
}
