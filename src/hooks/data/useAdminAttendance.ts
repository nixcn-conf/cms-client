export interface AdminAttendanceParams {
  eventId: string;
  name?: string;
  kyc_status?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export function useAdminAttendance(_params: AdminAttendanceParams) {
  // TODO: replace with generated hook after pnpm gen
  return { data: undefined, isPending: true, isError: false } as const;
}
