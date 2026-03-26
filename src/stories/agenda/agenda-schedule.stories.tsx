import type { Meta, StoryObj } from '@storybook/react-vite';
import { AgendaScheduleSkeleton } from '@/components/agenda/agenda-schedule.skeleton';
import { AgendaScheduleView } from '@/components/agenda/agenda-schedule.view';

const meta = {
  title: 'Agenda/AgendaSchedule',
  component: AgendaScheduleView,
} satisfies Meta<typeof AgendaScheduleView>;

export default meta;
type Story = StoryObj<typeof meta>;

const sampleSchedule = [
  {
    agenda_id: '1',
    name: 'Nix 在生产环境的实践',
    description: '这是一个详细的**描述**，支持 markdown。\n\n包含多段落。',
    start_time: '2026-04-15T10:00:00Z',
    end_time: '2026-04-15T10:30:00Z',
    submitter_username: 'alice',
  },
  {
    agenda_id: '2',
    name: 'Flakes 最佳实践',
    description: '',
    start_time: '2026-04-15T11:00:00Z',
    end_time: '2026-04-15T11:45:00Z',
    submitter_username: 'bob',
  },
];

export const Primary: Story = {
  args: {
    scheduleItems: sampleSchedule,
  },
};

export const Empty: Story = {
  args: {
    scheduleItems: [],
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <AgendaScheduleSkeleton />,
};
