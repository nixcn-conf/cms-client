import type { AttendanceRow } from './attendance-list.view';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useAdminAttendance } from '@/hooks/data/useAdminAttendance';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';
import { AttendanceListSkeleton } from './attendance-list.skeleton';
import { AttendanceListView } from './attendance-list.view';

interface AttendanceListContainerProps {
  eventId: string;
}

interface AttendanceApiRow {
  attendance_id: string;
  kyc_type?: string;
  kyc_status?: string;
  joined_at?: string;
  checked_in_at?: string | null;
  user_info: {
    user_id: string;
    username: string;
    nickname?: string;
    avatar?: string;
  };
}

export function mapKycStatusFilterToQuery(status: string | undefined) {
  if (status === 'approved') {
    return 'with_kyc';
  }
  return status;
}

export function AttendanceListContainer({ eventId }: AttendanceListContainerProps) {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('joined_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [nameFilter, setNameFilter] = useState('');
  const [kycStatusFilter, setKycStatusFilter] = useState<string | undefined>(undefined);

  const { data, isPending } = useAdminAttendance({
    eventId,
    name: nameFilter || undefined,
    kyc_status: mapKycStatusFilterToQuery(kycStatusFilter),
    page,
    page_size: 50,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  function handleSortChange(column: string) {
    if (sortBy === column) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    }
    else {
      setSortBy(column);
      setSortDir('desc');
    }
  }

  function handleNameFilterChange(name: string) {
    setNameFilter(name);
    setPage(1);
  }

  function handleKycStatusFilterChange(status: string | undefined) {
    setKycStatusFilter(status);
    setPage(1);
  }

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  const typedData = (data as unknown as { data?: { items?: AttendanceApiRow[]; total?: number } } | undefined)?.data;

  if (isPending || typedData === undefined) {
    return <AttendanceListSkeleton />;
  }

  const attendees: AttendanceRow[] = (typedData.items ?? []).map(row => ({
    user_id: row.user_info.user_id,
    username: row.user_info.username,
    nickname: row.user_info.nickname ?? '',
    avatar: row.user_info.avatar ?? '',
    kyc_type: row.kyc_type ?? null,
    kyc_status: row.kyc_status ?? null,
    joined_at: row.joined_at ?? '',
    checked_in_at: row.checked_in_at ?? null,
  }));

  return (
    <AttendanceListView
      attendees={attendees}
      total={typedData.total ?? attendees.length}
      page={page}
      pageSize={50}
      sortBy={sortBy}
      sortDir={sortDir}
      nameFilter={nameFilter}
      kycStatusFilter={kycStatusFilter}
      onPageChange={setPage}
      onSortChange={handleSortChange}
      onNameFilterChange={handleNameFilterChange}
      onKycStatusFilterChange={handleKycStatusFilterChange}
    />
  );
}
