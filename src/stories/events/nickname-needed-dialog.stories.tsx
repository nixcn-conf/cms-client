import type { Meta, StoryObj } from '@storybook/react-vite';
import { NicknameNeededDialogView } from '@/components/events/nickname-needed.dialog.view';
import { Dialog } from '@/components/ui/dialog';

const meta = {
  title: 'Events/NicknameNeededDialog',
  component: NicknameNeededDialogView,
  decorators: [
    Story => (
      <Dialog open={true}>
        <Story />
      </Dialog>
    ),
  ],
} satisfies Meta<typeof NicknameNeededDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    onAction: () => { },
  },
};
