import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getEventInfoQueryKey,
  getEventJoinedInfiniteQueryKey,
  getEventListInfiniteQueryKey,
  postEventJoinMutation,
} from '@/client/@tanstack/react-query.gen';
import { getAttendanceGuideQueryKey } from './useAttendanceGuide';

export function useJoinEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    ...postEventJoinMutation(),
    onSuccess: (_data, variables) => {
      const eventId = variables.body.event_id!;

      void queryClient.invalidateQueries({
        queryKey: getEventListInfiniteQueryKey(),
      });
      void queryClient.invalidateQueries({
        queryKey: getEventJoinedInfiniteQueryKey(),
      });
      void queryClient.invalidateQueries({
        queryKey: getEventInfoQueryKey({
          query: { event_id: eventId },
        }),
      });
      void queryClient.invalidateQueries({
        queryKey: getAttendanceGuideQueryKey(eventId),
      });
    },
  });
}
