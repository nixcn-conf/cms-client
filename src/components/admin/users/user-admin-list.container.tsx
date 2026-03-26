import type { UserRow } from './user-admin-list.view';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useAdminUsers } from '@/hooks/data/useAdminUsers';
import { useUserInfo } from '@/hooks/data/useUserInfo';
import { isOfficialAdmin } from '@/lib/permissions';
import { UserAdminListSkeleton } from './user-admin-list.skeleton';
import { UserAdminListView } from './user-admin-list.view';
import { UserPermissionEditDialogContainer } from './user-permission-edit.dialog.container';

export function UserAdminListContainer() {
  // ALL hooks BEFORE any conditional return
  const { data: userData } = useUserInfo();
  const currentUserId = userData.data?.user_id ?? '';
  const currentUserLevel = userData.data?.permission_level ?? 0;
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('permission_level');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [levelFilter, setLevelFilter] = useState<number | undefined>(undefined);
  const [editingUser, setEditingUser] = useState<{ userId: string; username: string; level: number } | null>(null);

  const { data, isPending } = useAdminUsers({
    permission_level: levelFilter,
    page,
    page_size: 50,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  useEffect(() => {
    if (!isOfficialAdmin(currentUserLevel)) {
      void navigate({ to: '/' });
    }
  }, [currentUserLevel, navigate]);

  function handleSortChange(column: string) {
    if (sortBy === column) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    }
    else {
      setSortBy(column);
      setSortDir('desc');
    }
  }

  function handleLevelFilterChange(level: number | undefined) {
    setLevelFilter(level);
    setPage(1);
  }

  function handleEditUser(userId: string, currentLevel: number) {
    // Find username from the current users list
    const typedUsers = (data as unknown as { data?: { items?: { user_id: string; username: string; permission_level: number }[] } } | undefined)?.data?.items ?? [];
    const user = typedUsers.find(u => u.user_id === userId);
    setEditingUser({ userId, username: user?.username ?? userId, level: currentLevel });
  }

  if (!isOfficialAdmin(currentUserLevel)) {
    return null;
  }

  const typedData = (data as unknown as { data?: { items?: UserRow[]; total?: number } } | undefined)?.data;

  if (isPending || typedData === undefined) {
    return <UserAdminListSkeleton />;
  }

  return (
    <>
      <UserAdminListView
        users={typedData.items ?? []}
        total={typedData.total ?? 0}
        page={page}
        pageSize={50}
        sortBy={sortBy}
        sortDir={sortDir}
        levelFilter={levelFilter}
        currentUserId={currentUserId}
        currentUserLevel={currentUserLevel}
        onPageChange={setPage}
        onSortChange={handleSortChange}
        onLevelFilterChange={handleLevelFilterChange}
        onEditUser={handleEditUser}
      />
      {editingUser !== null && (
        <UserPermissionEditDialogContainer
          open={true}
          onOpenChange={(open) => {
            if (!open)
              setEditingUser(null);
          }}
          targetUserId={editingUser.userId}
          targetUsername={editingUser.username}
          targetCurrentLevel={editingUser.level}
          currentUserLevel={currentUserLevel}
        />
      )}
    </>
  );
}
