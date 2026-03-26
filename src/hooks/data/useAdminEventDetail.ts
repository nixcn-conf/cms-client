import { useQuery } from '@tanstack/react-query';
import { getEventInfoOptions } from '@/client/@tanstack/react-query.gen';

export function useAdminEventDetail(eventId: string, enabled: boolean) {
  return useQuery({
    ...getEventInfoOptions({
      query: { event_id: eventId },
    }),
    enabled,
  });
}
