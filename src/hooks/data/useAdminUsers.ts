export interface AdminUsersParams {
  permission_level?: number;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminUsers(_params?: AdminUsersParams) {
  // TODO: replace with generated hook after pnpm gen
  return { data: undefined, isPending: true, isError: false } as const;
}
