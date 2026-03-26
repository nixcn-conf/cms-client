import type { Meta, StoryObj } from '@storybook/react-vite';
import { AgendaListSkeleton } from '@/components/admin/agenda/agenda-list.skeleton';
import { AgendaListView } from '@/components/admin/agenda/agenda-list.view';
import { exampleAdminEvents, exampleAgendas } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Agenda/AgendaList',
  component: AgendaListView,
} satisfies Meta<typeof AgendaListView>;

export default meta;
type Story = StoryObj<typeof meta>;

const decodedAgendas = exampleAgendas.map(a => ({
  ...a,
  description: a.description ? atob(a.description) : '',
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

export const Loading: Story = {
  render: () => <AgendaListSkeleton />,
};
