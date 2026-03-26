import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getRoleLabel } from '@/lib/permissions';

interface UserPermissionEditDialogViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUsername: string;
  targetCurrentLevel: number;
  assignableLevels: number[];
  onSubmit: (newLevel: number) => Promise<void>;
}

export function UserPermissionEditDialogView({
  open,
  onOpenChange,
  targetUsername,
  targetCurrentLevel,
  assignableLevels,
  onSubmit,
}: UserPermissionEditDialogViewProps) {
  const [selectedLevel, setSelectedLevel] = useState(targetCurrentLevel);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    setSelectedLevel(targetCurrentLevel);
  }, [targetCurrentLevel]);

  async function handleSubmit() {
    setIsPending(true);
    try {
      await onSubmit(selectedLevel);
    }
    finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            编辑用户权限 —
            {' '}
            {targetUsername}
          </DialogTitle>
        </DialogHeader>
        {assignableLevels.length === 0
          ? <p className="text-sm text-muted-foreground">无权修改此用户权限</p>
          : (
              <>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">当前权限：</span>
                    <Badge>
                      {getRoleLabel(targetCurrentLevel)}
                    </Badge>
                  </div>
                  <Select
                    value={String(selectedLevel)}
                    onValueChange={val => setSelectedLevel(Number(val))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {assignableLevels.map(level => (
                        <SelectItem key={level} value={String(level)}>
                          {getRoleLabel(level)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button
                    disabled={selectedLevel === targetCurrentLevel || isPending}
                    onClick={() => { void handleSubmit(); }}
                  >
                    {isPending ? '提交中…' : '确认修改'}
                  </Button>
                </DialogFooter>
              </>
            )}
      </DialogContent>
    </Dialog>
  );
}
