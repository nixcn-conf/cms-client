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
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserLevel, setEditingUserLevel] = useState<number>(0);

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
    setEditingUserId(userId);
    setEditingUserLevel(currentLevel);
  }

  if (!isOfficialAdmin(currentUserLevel)) {
    return null;
  }

  const typedData = data as unknown as { users?: UserRow[]; total?: number } | undefined;

  if (isPending || typedData === undefined) {
    return <UserAdminListSkeleton />;
  }

  const editingUser = editingUserId !== null
    ? (typedData.users ?? []).find(u => u.user_id === editingUserId)
    : undefined;

  return (
    <>
      <UserAdminListView
        users={typedData.users ?? []}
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
      {editingUserId !== null && editingUser !== undefined && (
        <UserPermissionEditDialogContainer
          open={editingUserId !== null}
          onOpenChange={(open) => {
            if (!open)
              setEditingUserId(null);
          }}
          targetUserId={editingUserId}
          targetUsername={editingUser.username}
          targetCurrentLevel={editingUserLevel}
          currentUserId={currentUserId}
          currentUserLevel={currentUserLevel}
        />
      )}
    </>
  );
}
