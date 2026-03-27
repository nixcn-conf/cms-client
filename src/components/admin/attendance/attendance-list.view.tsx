import type React from 'react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
  kyc_info: Record<string, unknown> | null;
  joined_at: string | null;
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
  enableKyc: boolean;
  onPageChange: (page: number) => void;
  onSortChange: (column: string) => void;
  onNameFilterChange: (name: string) => void;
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

const KYC_TYPE_MAP: Record<string, string> = {
  cnrid: '身份证',
  passport: '护照',
};

function kycTypeLabel(type: string | null) {
  if (type === null)
    return <span className="text-muted-foreground">—</span>;
  return <span>{KYC_TYPE_MAP[type] ?? type}</span>;
}

export function AttendanceListView({
  attendees,
  total,
  page,
  pageSize,
  sortBy,
  sortDir,
  nameFilter,
  enableKyc,
  onPageChange,
  onSortChange,
  onNameFilterChange,
}: AttendanceListViewProps) {
  const totalPages = Math.ceil(total / pageSize);
  const [kycInfoTarget, setKycInfoTarget] = useState<AttendanceRow | null>(null);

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
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10" />
            <SortableHeader column="username" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>用户名</SortableHeader>
            {enableKyc && <TableHead>KYC 类型</TableHead>}
            <SortableHeader column="joined_at" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>报名时间</SortableHeader>
            <SortableHeader column="checked_in_at" sortBy={sortBy} sortDir={sortDir} onSortChange={onSortChange}>签到时间</SortableHeader>
            {enableKyc && <TableHead>操作</TableHead>}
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
              {enableKyc && (
                <TableCell className="text-muted-foreground">
                  {kycTypeLabel(row.kyc_type)}
                </TableCell>
              )}
              <TableCell className="text-muted-foreground">
                {row.joined_at ? new Date(row.joined_at).toLocaleDateString('zh-CN') : '—'}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.checked_in_at !== null
                  ? new Date(row.checked_in_at).toLocaleDateString('zh-CN')
                  : '未签到'}
              </TableCell>
              {enableKyc && (
                <TableCell>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={row.kyc_info === null}
                    onClick={() => setKycInfoTarget(row)}
                  >
                    展示 KYC 信息
                  </Button>
                </TableCell>
              )}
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

      <Dialog open={kycInfoTarget !== null} onOpenChange={open => !open && setKycInfoTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              KYC 信息 —
              {' '}
              {kycInfoTarget?.username}
            </DialogTitle>
          </DialogHeader>
          <pre className="overflow-auto rounded-md bg-muted p-4 text-sm">
            {kycInfoTarget?.kyc_info !== null && kycInfoTarget?.kyc_info !== undefined
              ? JSON.stringify(kycInfoTarget.kyc_info, null, 2)
              : '无 KYC 信息'}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
