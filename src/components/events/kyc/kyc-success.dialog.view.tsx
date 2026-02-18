import { Check } from 'lucide-react';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../ui/dialog';

export function KycSuccessDialogView() {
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
    </DialogContent>
  );
}
