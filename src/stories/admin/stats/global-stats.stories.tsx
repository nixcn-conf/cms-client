import type { Meta, StoryObj } from '@storybook/react-vite';

import { GlobalStatsSkeleton } from '@/components/admin/stats/global-stats.skeleton';
import { GlobalStatsView } from '@/components/admin/stats/global-stats.view';
import { exampleGlobalStats } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Stats/GlobalStats',
  component: GlobalStatsView,
} satisfies Meta<typeof GlobalStatsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    totalUsers: exampleGlobalStats.total_users,
    permissionDistribution: exampleGlobalStats.permission_distribution,
    eventComparison: exampleGlobalStats.event_comparison,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <GlobalStatsSkeleton />,
};
