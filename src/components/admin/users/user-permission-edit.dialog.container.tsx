import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useUpdateUser } from '@/hooks/data/useUpdateUser';
import { getAssignableLevels } from '@/lib/permissions';
import { UserPermissionEditDialogView } from './user-permission-edit.dialog.view';

interface UserPermissionEditDialogContainerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUsername: string;
  targetCurrentLevel: number;
  currentUserId: string;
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
  const updateUser = useUpdateUser();
  const queryClient = useQueryClient();
  const assignableLevels = getAssignableLevels(currentUserLevel);

  async function handleSubmit(newLevel: number) {
    try {
      await updateUser.mutateAsync({ body: { user_id: targetUserId, permission_level: newLevel } } as unknown as Parameters<typeof updateUser.mutateAsync>[0]);
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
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
      targetUserId={targetUserId}
      targetUsername={targetUsername}
      targetCurrentLevel={targetCurrentLevel}
      assignableLevels={assignableLevels}
      onSubmit={handleSubmit}
    />
  );
}
