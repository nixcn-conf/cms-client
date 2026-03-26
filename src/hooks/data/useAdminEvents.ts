export interface AdminEventsParams {
  type?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminEvents(_params?: AdminEventsParams) {
  // TODO: replace with generated hook after pnpm gen
  return { data: undefined, isPending: true, isError: false } as const;
}
