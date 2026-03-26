import type { Meta, StoryObj } from '@storybook/react-vite';
import { AgendaListSkeleton } from '@/components/admin/agenda/agenda-list.skeleton';
import { AgendaListView } from '@/components/admin/agenda/agenda-list.view';
import { base64ToUtf8 } from '@/lib/utils';
import { exampleAdminEvents, exampleAgendas } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Agenda/AgendaList',
  component: AgendaListView,
} satisfies Meta<typeof AgendaListView>;

export default meta;
type Story = StoryObj<typeof meta>;

const decodedAgendas = exampleAgendas.map(a => ({
  ...a,
  description: a.description ? base64ToUtf8(a.description) : '',
  status: a.status as 'pending' | 'approved' | 'rejected',
}));

const event = exampleAdminEvents[0];

export const Primary: Story = {
  args: {
    agendas: decodedAgendas,
    isPublished: false,
    eventStartTime: event.start_time,
    eventEndTime: event.end_time,
    onApprove: () => {},
    onReject: () => {},
    onSchedule: () => {},
    onEdit: () => {},
  },
};

export const Published: Story = {
  args: {
    ...Primary.args,
    isPublished: true,
  },
};

const approvedScheduledAgendas = decodedAgendas.map(a => ({
  ...a,
  status: 'approved' as const,
  start_time: a.start_time !== '' ? a.start_time : '2026-04-15T11:00:00Z',
  end_time: a.end_time !== '' ? a.end_time : '2026-04-15T11:30:00Z',
}));

export const ApprovedScheduled: Story = {
  args: {
    ...Primary.args,
    agendas: approvedScheduledAgendas,
  },
};

const pendingAgendas = decodedAgendas.map(a => ({
  ...a,
  status: 'pending' as const,
}));

export const PendingAgendas: Story = {
  args: {
    ...Primary.args,
    agendas: pendingAgendas,
    isPublished: false,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <AgendaListSkeleton />,
};
