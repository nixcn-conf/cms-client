import { useQuery } from '@tanstack/react-query';
import { getEventCheckinQueryOptions } from '@/client/@tanstack/react-query.gen';

export function useCheckinStatus(eventId: string, enabled: boolean) {
  return useQuery({
    ...getEventCheckinQueryOptions({
      query: { event_id: eventId },
    }),
    enabled,
    refetchInterval: 3000,
  });
}
