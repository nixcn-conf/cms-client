import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getUserListQueryKey } from '@/client/@tanstack/react-query.gen';
import { useUpdateUserById } from '@/hooks/data/useUpdateUserById';
import { getAssignableLevels } from '@/lib/permissions';
import { UserPermissionEditDialogView } from './user-permission-edit.dialog.view';

interface UserPermissionEditDialogContainerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUsername: string;
  targetCurrentLevel: number;
  currentUserLevel: number;
}

export function UserPermissionEditDialogContainer({
  open,
  onOpenChange,
  targetUserId,
  targetUsername,
  targetCurrentLevel,
  currentUserLevel,
}: UserPermissionEditDialogContainerProps) {
  const updateUser = useUpdateUserById();
  const queryClient = useQueryClient();
  const assignableLevels = getAssignableLevels(currentUserLevel);

  async function handleSubmit(newLevel: number) {
    try {
      await updateUser.mutateAsync({ body: { permission_level: newLevel }, path: { user_id: targetUserId } });
      await queryClient.invalidateQueries({ queryKey: getUserListQueryKey({ query: {} } as Parameters<typeof getUserListQueryKey>[0]) });
      toast.success('权限已更新');
      onOpenChange(false);
    }
    catch {
      toast.error('更新失败');
    }
  }

  return (
    <UserPermissionEditDialogView
      open={open}
      onOpenChange={onOpenChange}
      targetUsername={targetUsername}
      targetCurrentLevel={targetCurrentLevel}
      assignableLevels={assignableLevels}
      onSubmit={handleSubmit}
    />
  );
}
