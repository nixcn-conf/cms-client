import {
  IconCalendarEvent,
  IconDashboard,
  IconUser,
} from '@tabler/icons-react';

export const navData = {
  navMain: [
    {
      title: '工作台',
      url: '/',
      icon: IconDashboard,
    },
    {
      title: '活动列表',
      url: '/events',
      icon: IconCalendarEvent,
    },
  ],
  navSecondary: [
    {
      title: '个人资料',
      url: '/profile',
      icon: IconUser,
    },
  ],
};
export type NavData = typeof navData;

export { navAdmin } from '@/lib/permissions';
export type { AdminNavItem } from '@/lib/permissions';
