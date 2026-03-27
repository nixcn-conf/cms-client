import type { AdminEventRow } from './event-admin-list.view';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDeleteEvent } from '@/hooks/data/useAdminEventMutations';
import { useAdminEvents } from '@/hooks/data/useAdminEvents';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { canManageEvents } from '@/lib/permissions';
import { EventAdminListSkeleton } from './event-admin-list.skeleton';
import { EventAdminListView } from './event-admin-list.view';

export function EventAdminListContainer() {
  const { data: userData } = useUserInfo();
  const permissionLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  // All hooks MUST be called before any conditional return (Rules of Hooks)
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('start_time');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined);

  const { data, isLoading } = useAdminEvents({
    type: typeFilter,
    page,
    page_size: 20,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  const { mutateAsync: deleteEvent } = useDeleteEvent();

  function handleSortChange(column: string) {
    if (sortBy === column) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    }
    else {
      setSortBy(column);
      setSortDir('desc');
    }
  }

  function handleTypeFilterChange(type: string | undefined) {
    setTypeFilter(type);
    setPage(1);
  }

  async function handleDelete(eventId: string) {
    try {
      await deleteEvent({ body: { event_id: eventId } });
      toast.success('活动已删除');
      // TODO: invalidate admin events query after pnpm gen
    }
    catch {
      toast.error('删除失败，请重试');
    }
  }

  // Permission guard — redirect after all hooks are called
  useEffect(() => {
    if (!canManageEvents(permissionLevel)) {
      void navigate({ to: '/' });
    }
  }, [permissionLevel, navigate]);

  if (!canManageEvents(permissionLevel)) {
    return null;
  }

  if (isLoading) {
    return <EventAdminListSkeleton />;
  }

  // TODO: remove casts when real hook is wired after pnpm gen; data will be typed
  return (
    <EventAdminListView
      events={((data as { data?: { items?: AdminEventRow[] } } | undefined)?.data?.items ?? [])}
      total={(data as { data?: { total?: number } } | undefined)?.data?.total ?? 0}
      page={page}
      pageSize={20}
      sortBy={sortBy}
      sortDir={sortDir}
      typeFilter={typeFilter}
      permissionLevel={permissionLevel}
      onPageChange={setPage}
      onSortChange={handleSortChange}
      onTypeFilterChange={handleTypeFilterChange}
      onDelete={eventId => void handleDelete(eventId)}
    />
  );
}
