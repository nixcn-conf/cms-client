import type React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

export interface AttendanceRow {
  user_id: string;
  username: string;
  nickname: string;
  avatar: string;
  kyc_type: string | null;
  kyc_status: string | null;
  joined_at: string;
  checked_in_at: string | null;
}

interface AttendanceListViewProps {
  attendees: AttendanceRow[];
  total: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  nameFilter: string;
  kycStatusFilter: string | undefined;
  onPageChange: (page: number) => void;
  onSortChange: (column: string) => void;
  onNameFilterChange: (name: string) => void;
  onKycStatusFilterChange: (status: string | undefined) => void;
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

function kycStatusBadge(status: string | null) {
  if (status === null)
    return <span className="text-muted-foreground">—</span>;
  const map: Record<string, { variant: 'secondary' | 'default' | 'destructive'; label: string }> = {
    pending: { variant: 'secondary', label: '待审核' },
    approved: { variant: 'default', label: '已通过' },
    rejected: { variant: 'destructive', label: '已驳回' },
  };
  const entry = map[status];
  if (entry === undefined)
    return <span className="text-muted-foreground">{status}</span>;
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}

const KYC_STATUS_OPTIONS = [
  { label: '全部', value: '__all__' },
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
] as const;

export function AttendanceListView({
  attendees,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  nameFilter,
  kycStatusFilter,
  onPageChange,
  onSortChange,
  onNameFilterChange,
  onKycStatusFilterChange,
}: AttendanceListViewProps) {
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 lg:p-6">
      <h2 className="text-lg font-semibold">出勤管理</h2>

      <div className="flex gap-2">
        <Input
          className="w-48"
          placeholder="搜索用户名"
          value={nameFilter}
          onChange={e => onNameFilterChange(e.target.value)}
        />
        <Select
          value={kycStatusFilter ?? '__all__'}
          onValueChange={val => onKycStatusFilterChange(val === '__all__' ? undefined : val)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KYC_STATUS_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>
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
            <TableHead>KYC 类型</TableHead>
            <TableHead>KYC 状态</TableHead>
            <SortableHeader column="joined_at" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>报名时间</SortableHeader>
            <SortableHeader column="checked_in_at" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>签到时间</SortableHeader>
          </TableRow>
        </TableHeader>
        <TableBody>
          {attendees.map(row => (
            <TableRow key={row.user_id}>
              <TableCell>
                {row.avatar
                  ? <img src={row.avatar} alt="" className="size-8 rounded-full object-cover" />
                  : <div className="size-8 rounded-full bg-muted" />}
              </TableCell>
              <TableCell>
                <div className="font-medium">{row.username}</div>
                <div className="text-xs text-muted-foreground">{row.nickname}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.kyc_type ?? '—'}
              </TableCell>
              <TableCell>
                {kycStatusBadge(row.kyc_status)}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {new Date(row.joined_at).toLocaleDateString('zh-CN')}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.checked_in_at !== null
                  ? new Date(row.checked_in_at).toLocaleDateString('zh-CN')
                  : '未签到'}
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
