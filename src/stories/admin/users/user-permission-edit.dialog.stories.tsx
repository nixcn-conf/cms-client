import type { Meta, StoryObj } from '@storybook/react-vite';
import { UserPermissionEditDialogView } from '@/components/admin/users/user-permission-edit.dialog.view';
import { getAssignableLevels } from '@/lib/permissions';

const meta = {
  title: 'Admin/Users/UserPermissionEditDialog',
  component: UserPermissionEditDialogView,
} satisfies Meta<typeof UserPermissionEditDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Lv40Editor: Story = {
  args: {
    open: true,
    onOpenChange: () => {},
    targetUserId: '3',
    targetUsername: 'alice',
    targetCurrentLevel: 10,
    assignableLevels: getAssignableLevels(40),
    onSubmit: async () => {},
  },
};

export const Lv50Editor: Story = {
  args: {
    ...Lv40Editor.args,
    targetCurrentLevel: 40,
    assignableLevels: getAssignableLevels(50),
  },
};
