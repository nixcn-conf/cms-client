import type { Meta, StoryObj } from '@storybook/react-vite';
import { AgendaMyListSkeleton } from '@/components/agenda/agenda-my-list.skeleton';
import { AgendaMyListView } from '@/components/agenda/agenda-my-list.view';
import { Button } from '@/components/ui/button';

const meta = {
  title: 'Agenda/AgendaMyList',
  component: AgendaMyListView,
} satisfies Meta<typeof AgendaMyListView>;

export default meta;
type Story = StoryObj<typeof meta>;

const sampleAgendas = [
  {
    agenda_id: '1',
    name: 'Nix 在生产环境的实践',
    description: '探讨 Nix 在实际生产中的使用场景',
    status: 'approved' as const,
    start_time: '2026-04-15T10:00:00Z',
    end_time: '2026-04-15T10:30:00Z',
  },
  {
    agenda_id: '2',
    name: 'Flakes 最佳实践',
    description: '深入讲解 Nix Flakes 的最佳实践',
    status: 'pending' as const,
    start_time: '',
    end_time: '',
  },
  {
    agenda_id: '3',
    name: '被驳回的提案',
    description: '',
    status: 'rejected' as const,
    start_time: '',
    end_time: '',
  },
];

export const Primary: Story = {
  args: {
    agendas: sampleAgendas,
    isSubmissionBlocked: false,
    renderEditAction: () => <Button variant="outline" size="sm">编辑</Button>,
  },
};

export const Published: Story = {
  args: {
    ...Primary.args,
    isSubmissionBlocked: true,
  },
};

export const Empty: Story = {
  args: {
    agendas: [],
    isSubmissionBlocked: false,
    renderEditAction: () => null,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <AgendaMyListSkeleton />,
};
