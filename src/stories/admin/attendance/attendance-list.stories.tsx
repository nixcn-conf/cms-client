import type { Meta, StoryObj } from '@storybook/react-vite';
import { AttendanceListSkeleton } from '@/components/admin/attendance/attendance-list.skeleton';
import { AttendanceListView } from '@/components/admin/attendance/attendance-list.view';
import { exampleAttendance } from '@/stories/admin/admin.examples';

const meta = {
  title: 'Admin/Attendance/AttendanceList',
  component: AttendanceListView,
} satisfies Meta<typeof AttendanceListView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    attendees: exampleAttendance,
    total: 2,
    page: 1,
    pageSize: 50,
    sortBy: 'joined_at',
    sortDir: 'desc',
    nameFilter: '',
    kycStatusFilter: undefined,
    onPageChange: () => {},
    onSortChange: () => {},
    onNameFilterChange: () => {},
    onKycStatusFilterChange: () => {},
  },
};

export const Loading: Story = {
  args: {} as NonNullable<Story['args']>,
  render: () => <AttendanceListSkeleton />,
};
