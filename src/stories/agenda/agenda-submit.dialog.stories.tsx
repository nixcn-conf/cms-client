import type { Meta, StoryObj } from '@storybook/react-vite';
import { AgendaSubmitDialogSkeleton } from '@/components/agenda/agenda-submit.dialog.skeleton';
import { AgendaSubmitDialogView } from '@/components/agenda/agenda-submit.dialog.view';
import { Button } from '@/components/ui/button';

const meta = {
  title: 'Agenda/AgendaSubmitDialog',
  component: AgendaSubmitDialogView,
} satisfies Meta<typeof AgendaSubmitDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Create: Story = {
  args: {
    mode: 'create',
    defaultValues: undefined,
    isBlocked: false,
    blockReason: undefined,
    onSubmit: async () => {},
    trigger: <Button>提交议程</Button>,
  },
};

export const Edit: Story = {
  args: {
    mode: 'edit',
    defaultValues: { name: 'Nix 在生产环境的实践', description: '探讨 Nix 在实际生产中的使用' },
    isBlocked: false,
    blockReason: undefined,
    onSubmit: async () => {},
    trigger: <Button variant="outline" size="sm">编辑</Button>,
  },
};

export const BlockedDeadline: Story = {
  args: {
    mode: 'create',
    isBlocked: true,
    blockReason: '活动已开始，无法再提交议程',
    onSubmit: async () => {},
    trigger: <Button disabled>提交议程</Button>,
  },
};

export const BlockedLimit: Story = {
  args: {
    mode: 'create',
    isBlocked: true,
    blockReason: '您已提交 5 个待审核议程',
    onSubmit: async () => {},
    trigger: <Button disabled>提交议程</Button>,
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <AgendaSubmitDialogSkeleton />,
};
