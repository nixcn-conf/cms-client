import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppSidebar } from '@/components/sidebar/app-sidebar.view';
import { NavAdmin } from '@/components/sidebar/nav-admin.view';
import { NavUserSkeleton } from '@/components/sidebar/nav-user.skeletion';
import { NavUserView } from '@/components/sidebar/nav-user.view';
import { SidebarProvider } from '@/components/ui/sidebar';
import { navData } from '@/lib/navData';
import { navAdmin } from '@/lib/permissions';
import { user } from '../exampleUser';

const meta = {
  title: 'Layout/Sidebar',
  component: AppSidebar,
  decorators: [
    Story => (
      <SidebarProvider
        style={
          {
            '--sidebar-width': 'calc(var(--spacing) * 72)',
            '--header-height': 'calc(var(--spacing) * 12)',
          } as React.CSSProperties
        }
      >
        <Story />
      </SidebarProvider>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof AppSidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    navData,
    footerWidget: <NavUserView user={user} />,
  },
};

export const Loading: Story = {
  args: {
    navData,
    footerWidget: <NavUserSkeleton />,
  },
};

export const AdminLv30: Story = {
  args: {
    navData,
    footerWidget: <NavUserView user={user} />,
    adminNav: <NavAdmin items={navAdmin.filter(i => i.minLevel <= 30)} />,
  },
};

export const AdminLv40: Story = {
  args: {
    navData,
    footerWidget: <NavUserView user={user} />,
    adminNav: <NavAdmin items={navAdmin} />,
  },
};
