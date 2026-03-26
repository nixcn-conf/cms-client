import { useQuery } from '@tanstack/react-query';
import { getUserListOptions } from '@/client/@tanstack/react-query.gen';

export interface AdminUsersParams {
  permission_level?: number;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminUsers(params?: AdminUsersParams) {
  const page = params?.page ?? 1;
  const pageSize = params?.page_size ?? 50;
  return useQuery(getUserListOptions({
    query: {
      offset: String((page - 1) * pageSize),
      limit: String(pageSize),
      sort_by: params?.sort_by,
      sort_order: params?.sort_dir,
      permission_level: params?.permission_level,
    },
  }));
}
