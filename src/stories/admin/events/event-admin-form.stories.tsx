import type { Meta, StoryObj } from '@storybook/react-vite';
import { EventAdminFormSkeleton } from '@/components/admin/events/event-admin-form.skeleton';
import { EventAdminFormView } from '@/components/admin/events/event-admin-form.view';
import { PERMISSION_LEVELS } from '@/lib/permissions';

const meta = {
  title: 'Admin/Events/EventAdminForm',
  component: EventAdminFormView,
} satisfies Meta<typeof EventAdminFormView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CreateLv30: Story = {
  args: {
    mode: 'create',
    permissionLevel: PERMISSION_LEVELS.PARTY_EVENT_HOLDER,
    onSubmit: async () => {},
  },
};

export const CreateLv40: Story = {
  args: {
    mode: 'create',
    permissionLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
    onSubmit: async () => {},
  },
};

export const Edit: Story = {
  args: {
    mode: 'edit',
    permissionLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
    defaultValues: {
      name: 'NixOS 2026 Annual Meetup',
      subtitle: '全国最大的 NixOS 用户聚会',
      description: '这是活动的详细介绍内容。',
      thumbnail: '',
      start_time: '2026-04-15T09:00',
      end_time: '2026-04-15T18:00',
      attendance_guide: '请携带身份证参加活动。',
      type: 'official',
      enable_kyc: true,
      is_agenda_published: false,
    },
    isAgendaPublishBlocked: { pendingCount: 2, unscheduledCount: 1 },
    onSubmit: async () => {},
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <EventAdminFormSkeleton />,
};
