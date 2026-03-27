import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getEventAttendanceOptions } from '@/client/@tanstack/react-query.gen';

export interface AdminAttendanceParams {
  eventId: string;
  name?: string;
  kyc_status?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminAttendance(params: AdminAttendanceParams) {
  const page = params.page ?? 1;
  const pageSize = params.page_size ?? 50;
  return useQuery({
    ...getEventAttendanceOptions({
      query: {
        event_id: params.eventId,
        name: params.name,
        kyc_status: params.kyc_status,
        limit: pageSize,
        offset: (page - 1) * pageSize,
        sort_by: params.sort_by,
        sort_order: params.sort_dir,
      },
    }),
    placeholderData: keepPreviousData,
  });
}
