import { useInfiniteQuery } from '@tanstack/react-query';
import { isNil } from 'lodash-es';
import { getEventJoinedInfiniteOptions } from '@/client/@tanstack/react-query.gen';

export function useJoinedEvents() {
  return useInfiniteQuery({
    ...getEventJoinedInfiniteOptions({
      query: {},
    }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const currentData = lastPage?.data;
      if (!isNil(currentData) && currentData.length === 20) {
        return allPages.length * 20;
      }
      return undefined;
    },
  });
}
