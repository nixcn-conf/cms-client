import type { Meta, StoryObj } from '@storybook/react-vite';

import { EventStatsSkeleton } from '@/components/admin/stats/event-stats.skeleton';
import { EventStatsView } from '@/components/admin/stats/event-stats.view';
import { exampleEventStats } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Stats/EventStats',
  component: EventStatsView,
} satisfies Meta<typeof EventStatsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    joinCount: exampleEventStats.join_count,
    checkinCount: exampleEventStats.checkin_count,
    checkinRate: exampleEventStats.checkin_rate,
    kycPassRate: exampleEventStats.kyc_pass_rate,
    agendaCount: exampleEventStats.agenda_count,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <EventStatsSkeleton />,
};
