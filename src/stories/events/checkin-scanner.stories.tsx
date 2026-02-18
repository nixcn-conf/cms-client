import type { Meta, StoryObj } from '@storybook/react-vite';
import { CheckinScannerDialogView } from '@/components/checkin/checkin-scanner.dialog.view';
import { Dialog } from '@/components/ui/dialog';

const meta = {
  title: 'Events/CheckinScannerDialog',
  component: CheckinScannerDialogView,
  decorators: [
    Story => (
      <Dialog open={true}>
        <Story />
      </Dialog>
    ),
  ],
} satisfies Meta<typeof CheckinScannerDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    onScan: (value) => {
      // eslint-disable-next-line no-console
      console.log('Scanned value:', value);
    },
  },
};
