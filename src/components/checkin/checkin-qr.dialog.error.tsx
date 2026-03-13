import { TicketX } from 'lucide-react';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';

export function CheckinQrDialogError() {
  return (
    <DialogContent className="max-h-[calc(100vh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-y-auto p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle>签到码</DialogTitle>
        <DialogDescription>
          签到码获取出错。请稍后重试。
          <div className="my-8 flex justify-center sm:my-12">
            <TicketX size={88} className="stroke-[1.5] sm:size-[100px]" />
          </div>
        </DialogDescription>
      </DialogHeader>
    </DialogContent>
  );
}
