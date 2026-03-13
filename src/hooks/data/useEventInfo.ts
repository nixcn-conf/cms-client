import { useSuspenseQuery } from '@tanstack/react-query';
import { getEventInfoOptions } from '@/client/@tanstack/react-query.gen';

export function useEventInfo(eventId: string) {
  return useSuspenseQuery({
    ...getEventInfoOptions({
      query: { event_id: eventId },
    }),
    staleTime: 10 * 60 * 1000,
  });
}
