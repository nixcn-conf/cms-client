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
    kyc_status: kycStatusFilter,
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

  const typedData = data as unknown as { attendees?: AttendanceRow[]; total?: number } | undefined;

  if (isPending || typedData === undefined) {
    return <AttendanceListSkeleton />;
  }

  return (
    <AttendanceListView
      attendees={typedData?.attendees ?? []}
      total={typedData?.total ?? 0}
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
