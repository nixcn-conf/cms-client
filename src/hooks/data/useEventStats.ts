import { useQuery } from '@tanstack/react-query';
import { getEventStatsOptions } from '@/client/@tanstack/react-query.gen';

export function useEventStats(eventId: string) {
  return useQuery(getEventStatsOptions({
    query: { event_id: eventId },
  }));
}
