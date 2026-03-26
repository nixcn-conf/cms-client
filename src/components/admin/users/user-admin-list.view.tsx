import type React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { canEditPermission, getRoleLabel } from '@/lib/permissions';

export interface UserRow {
  user_id: string;
  username: string;
  nickname: string;
  email: string;
  avatar: string;
  permission_level: number;
}

interface UserAdminListViewProps {
  users: UserRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  levelFilter: number | undefined;
  currentUserId: string;
  currentUserLevel: number;
  onPageChange: (page: number) => void;
  onSortChange: (column: string) => void;
  onLevelFilterChange: (level: number | undefined) => void;
  onEditUser: (userId: string, currentLevel: number) => void;
}

interface SortableHeaderProps {
  column: string;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSortChange: (col: string) => void;
  children: React.ReactNode;
}

function SortableHeader({ column, sortBy, sortDir, onSortChange, children }: SortableHeaderProps) {
  const isActive = sortBy === column;
  return (
    <TableHead
      className="cursor-pointer select-none"
      onClick={() => onSortChange(column)}
    >
      <span className="flex items-center gap-1">
        {children}
        {isActive && (sortDir === 'asc' ? '↑' : '↓')}
      </span>
    </TableHead>
  );
}

function permissionBadgeVariant(level: number): 'default' | 'secondary' | 'destructive' {
  if (level === 0)
    return 'destructive';
  if (level >= 40)
    return 'default';
  return 'secondary';
}

const PERMISSION_LEVEL_OPTIONS = [
  { label: '全部', value: undefined },
  { label: `封禁 (Lv0)`, value: 0 },
  { label: `受限 (Lv5)`, value: 5 },
  { label: `普通用户 (Lv10)`, value: 10 },
  { label: `开发者 (Lv15)`, value: 15 },
  { label: `签到管理员 (Lv20)`, value: 20 },
  { label: `社区活动主办 (Lv30)`, value: 30 },
  { label: `官方管理员 (Lv40)`, value: 40 },
  { label: `系统管理员 (Lv50)`, value: 50 },
] as const;

export function UserAdminListView({
  users,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  levelFilter,
  currentUserId,
  currentUserLevel,
  onPageChange,
  onSortChange,
  onLevelFilterChange,
  onEditUser,
}: UserAdminListViewProps) {
  const totalPages = Math.ceil(total / pageSize);
  const lv50Count = users.filter(u => u.permission_level >= 50).length;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">用户管理</h2>

      <div className="flex gap-2">
        <Select
          value={levelFilter === undefined ? '__all__' : String(levelFilter)}
          onValueChange={val => onLevelFilterChange(val === '__all__' ? undefined : Number(val))}
        >
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERMISSION_LEVEL_OPTIONS.map(opt => (
              <SelectItem
                key={opt.value === undefined ? '__all__' : String(opt.value)}
                value={opt.value === undefined ? '__all__' : String(opt.value)}
              >
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10" />
            <SortableHeader column="username" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>用户名</SortableHeader>
            <TableHead>邮箱</TableHead>
            <SortableHeader column="permission_level" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>权限等级</SortableHeader>
            <TableHead>操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map(row => (
            <TableRow
              key={row.user_id}
              className={canEditPermission(currentUserLevel, currentUserId, row.permission_level, row.user_id, lv50Count) ? 'cursor-pointer' : undefined}
              onClick={() => {
                if (canEditPermission(currentUserLevel, currentUserId, row.permission_level, row.user_id, lv50Count))
                  onEditUser(row.user_id, row.permission_level);
              }}
            >
              <TableCell>
                {row.avatar !== ''
                  ? <img src={row.avatar} alt="" className="size-8 rounded-full object-cover" />
                  : <div className="size-8 rounded-full bg-muted" />}
              </TableCell>
              <TableCell>
                <div className="font-medium">{row.username}</div>
                <div className="text-xs text-muted-foreground">{row.nickname}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.email}
              </TableCell>
              <TableCell>
                <Badge variant={permissionBadgeVariant(row.permission_level)}>
                  {getRoleLabel(row.permission_level)}
                </Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!canEditPermission(currentUserLevel, currentUserId, row.permission_level, row.user_id, lv50Count)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditUser(row.user_id, row.permission_level);
                  }}
                >
                  编辑权限
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            上一页
          </Button>
          <span className="text-sm text-muted-foreground">
            {page}
            {' '}
            /
            {' '}
            {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </div>
  );
}
