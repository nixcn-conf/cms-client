import { useEventInfo } from '@/hooks/data/useEventInfo';
import { EventDetailView } from './event-detail.view';
import { toEventInfo } from './types';

export function EventDetailContainer({ eventId }: { eventId: string }) {
  const { data } = useEventInfo(eventId);

  return <EventDetailView event={toEventInfo(data.data!)} />;
}
