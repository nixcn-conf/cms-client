import { useQuery } from '@tanstack/react-query';
import { getEventInfoOptions } from '@/client/@tanstack/react-query.gen';

export function useAdminEventDetail(eventId: string) {
  return useQuery(getEventInfoOptions({
    query: { event_id: eventId },
  }));
}
