import { Check } from 'lucide-react';
import { Button } from '../../ui/button';
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../ui/dialog';

export function KycSuccessDialogView({ onConfirm }: { onConfirm: () => void }) {
  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>成功</DialogTitle>
        <DialogDescription>
          <p>已完成身份认证。</p>
          <div className="flex justify-center my-12">
            <Check size={100} />
          </div>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onConfirm}>完成</Button>
      </DialogFooter>
    </DialogContent>
  );
}
