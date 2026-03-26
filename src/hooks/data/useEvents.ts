import { useInfiniteQuery } from '@tanstack/react-query';
import { isNil } from 'lodash-es';
import { getEventListInfiniteOptions } from '@/client/@tanstack/react-query.gen';

export function useEvents() {
  return useInfiniteQuery({
    ...getEventListInfiniteOptions({
      query: { offset: 0 },
    }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const items = lastPage?.data?.items;
      if (!isNil(items) && items.length === 20) {
        return allPages.length * 20;
      }
      return undefined;
    },
  });
}
