import type { Meta, StoryObj } from '@storybook/react-vite';
import type { AdminEventRow } from '@/components/admin/events/event-admin-list.view';
import { EventAdminListSkeleton } from '@/components/admin/events/event-admin-list.skeleton';
import { EventAdminListView } from '@/components/admin/events/event-admin-list.view';
import { PERMISSION_LEVELS } from '@/lib/permissions';
import { exampleAdminEvents } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Events/EventAdminList',
  component: EventAdminListView,
} satisfies Meta<typeof EventAdminListView>;

export default meta;
type Story = StoryObj<typeof meta>;

const baseArgs = {
  events: exampleAdminEvents as AdminEventRow[],
  total: 2,
  page: 1,
  pageSize: 20,
  sortBy: 'start_time',
  sortDir: 'desc' as const,
  typeFilter: undefined,
  permissionLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
  onPageChange: () => {},
  onSortChange: () => {},
  onTypeFilterChange: () => {},
  onDelete: () => {},
};

export const Lv40: Story = {
  args: baseArgs,
};

export const Lv30: Story = {
  args: {
    ...baseArgs,
    permissionLevel: PERMISSION_LEVELS.PARTY_EVENT_HOLDER,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <EventAdminListSkeleton />,
};
