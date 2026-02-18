import type { Meta, StoryObj } from '@storybook/react-vite';
import { EditProfileDialogView } from '@/components/profile/edit-profile.dialog.view';
import { user } from '../exampleUser';

const meta = {
  title: 'Profile/EditDialog',
  component: EditProfileDialogView,
  decorators: [
    Story => (
      <div style={{
        height: '100vh',
        maxWidth: '256px',
        margin: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof EditProfileDialogView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    user,
    updateProfile: async () => { },
  },
  parameters: {
    layout: 'fullscreen',
  },
};
