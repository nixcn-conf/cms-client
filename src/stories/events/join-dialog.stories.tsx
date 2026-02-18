import type { Meta, StoryObj } from '@storybook/react-vite';
import { EventJoinDialogView } from '@/components/events/event-join.dialog.view';
import { Dialog } from '@/components/ui/dialog';
import { exampleEvent } from './event.example';

const meta = {
  title: 'Events/JoinDialog',
  component: EventJoinDialogView,
  decorators: [
    Story => (
      <Dialog open={true}>
        <Story />
      </Dialog>
    ),
  ],
} satisfies Meta<typeof EventJoinDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Confirm: Story = {
  args: {
    event: exampleEvent,
    onJoinEvent: () => { },
    isPending: false,
  },
};
