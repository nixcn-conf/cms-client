import type { Meta, StoryObj } from '@storybook/react-vite';
import { UserAdminListSkeleton } from '@/components/admin/users/user-admin-list.skeleton';
import { UserAdminListView } from '@/components/admin/users/user-admin-list.view';
import { exampleUsers } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Users/UserAdminList',
  component: UserAdminListView,
} satisfies Meta<typeof UserAdminListView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Lv40View: Story = {
  args: {
    users: exampleUsers,
    total: 3,
    page: 1,
    pageSize: 50,
    sortBy: 'permission_level',
    sortDir: 'desc',
    levelFilter: undefined,
    currentUserId: '2', // moderator (Lv40)
    currentUserLevel: 40,
    onPageChange: () => {},
    onSortChange: () => {},
    onLevelFilterChange: () => {},
    onEditUser: () => {},
  },
};

export const Lv50View: Story = {
  args: {
    ...Lv40View.args,
    currentUserId: '1', // admin (Lv50)
    currentUserLevel: 50,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <UserAdminListSkeleton />,
};
