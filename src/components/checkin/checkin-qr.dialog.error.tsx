import { TicketX } from 'lucide-react';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';

export function CheckinQrDialogError() {
  return (
    <DialogContent className="sm:max-w-[425px]">
      <DialogHeader>
        <DialogTitle>签到码</DialogTitle>
        <DialogDescription>
          签到码获取出错。请稍后重试。
          <div className="flex justify-center my-12">
            <TicketX size={100} className="stroke-[1.5]" />
          </div>
        </DialogDescription>
      </DialogHeader>
    </DialogContent>
  );
}
