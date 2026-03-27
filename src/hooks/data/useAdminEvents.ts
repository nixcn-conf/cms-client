import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getEventListOptions } from '@/client/@tanstack/react-query.gen';

export interface AdminEventsParams {
  type?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminEvents(params?: AdminEventsParams) {
  const page = params?.page ?? 1;
  const pageSize = params?.page_size ?? 20;
  return useQuery({
    ...getEventListOptions({
      query: {
        offset: (page - 1) * pageSize,
        limit: pageSize,
        type: params?.type,
        sort_by: params?.sort_by,
        sort_order: params?.sort_dir,
      },
    }),
    placeholderData: keepPreviousData,
  });
}
