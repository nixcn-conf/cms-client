import type { Icon } from '@tabler/icons-react';
import {
  IconCalendarEvent,
  IconChartBar,
  IconUsers,
} from '@tabler/icons-react';

export const PERMISSION_LEVELS = {
  BANNED: 0,
  LIMITED: 5,
  NORMAL: 10,
  DEVELOPER: 15,
  CHECKIN_MANAGER: 20,
  PARTY_EVENT_HOLDER: 30,
  OFFICIAL_ADMIN: 40,
  SYSTEM_ADMIN: 50,
} as const;

export type PermissionLevel = typeof PERMISSION_LEVELS[keyof typeof PERMISSION_LEVELS];

export const ROLE_LABELS: Record<number, string> = {
  [PERMISSION_LEVELS.BANNED]: '封禁',
  [PERMISSION_LEVELS.LIMITED]: '受限',
  [PERMISSION_LEVELS.NORMAL]: '普通用户',
  [PERMISSION_LEVELS.DEVELOPER]: '开发者',
  [PERMISSION_LEVELS.CHECKIN_MANAGER]: '签到管理员',
  [PERMISSION_LEVELS.PARTY_EVENT_HOLDER]: '社区活动主办',
  [PERMISSION_LEVELS.OFFICIAL_ADMIN]: '官方管理员',
  [PERMISSION_LEVELS.SYSTEM_ADMIN]: '系统管理员',
};

export function getRoleLabel(level: number): string {
  return ROLE_LABELS[level] ?? `Lv${level}`;
}

/** Can access admin event management (Lv30+) */
export function canManageEvents(level: number): boolean {
  return level >= PERMISSION_LEVELS.PARTY_EVENT_HOLDER;
}

/** Can manage ALL events + users + stats (Lv40+) */
export function isOfficialAdmin(level: number): boolean {
  return level >= PERMISSION_LEVELS.OFFICIAL_ADMIN;
}

/** Can edit permission levels of Lv40 users (Lv50 only) */
export function isSystemAdmin(level: number): boolean {
  return level >= PERMISSION_LEVELS.SYSTEM_ADMIN;
}

/**
 * Returns the assignable permission levels for an editor.
 * Lv40: can assign Lv0-Lv30. Lv50: can assign Lv0-Lv50.
 */
export function getAssignableLevels(editorLevel: number): number[] {
  if (editorLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN) {
    return [0, 5, 10, 15, 20, 30, 40, 50];
  }
  if (editorLevel >= PERMISSION_LEVELS.OFFICIAL_ADMIN) {
    return [0, 5, 10, 15, 20, 30];
  }
  return [];
}

/**
 * Can this editor change the target user's permission level?
 * - Self-editing blocked
 * - Lv40 cannot edit Lv40+ users
 * - Lv50 can edit anyone except self
 * - Last-Lv50 protection: if target is the only Lv50, their level cannot be changed
 */
export function canEditPermission(
  editorLevel: number,
  editorUserId: string,
  targetLevel: number,
  targetUserId: string,
  lv50Count: number,
): boolean {
  if (editorUserId === targetUserId)
    return false;
  if (targetLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN && lv50Count <= 1)
    return false;
  if (editorLevel >= PERMISSION_LEVELS.SYSTEM_ADMIN)
    return true;
  if (editorLevel >= PERMISSION_LEVELS.OFFICIAL_ADMIN) {
    return targetLevel < PERMISSION_LEVELS.OFFICIAL_ADMIN;
  }
  return false;
}

/** Admin nav items — filtered by permission level at render time */
export interface AdminNavItem {
  title: string;
  url: string;
  icon: Icon;
  minLevel: number;
}

export const navAdmin: AdminNavItem[] = [
  {
    title: '活动管理',
    url: '/admin/events',
    icon: IconCalendarEvent,
    minLevel: PERMISSION_LEVELS.PARTY_EVENT_HOLDER,
  },
  {
    title: '用户管理',
    url: '/admin/users',
    icon: IconUsers,
    minLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
  },
  {
    title: '全局统计',
    url: '/admin/stats',
    icon: IconChartBar,
    minLevel: PERMISSION_LEVELS.OFFICIAL_ADMIN,
  },
];
