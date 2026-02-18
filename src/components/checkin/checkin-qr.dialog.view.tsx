import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { QRCode } from '../ui/shadcn-io/qr-code';

export function CheckinQrDialogView({ checkinCode }: { checkinCode: string }) {
  return (
    <DialogContent className="sm:max-w-[425px]">
      <DialogHeader>
        <DialogTitle>签到码</DialogTitle>
        <DialogDescription>
          请工作人员扫描下面的二维码为你签到。
        </DialogDescription>
      </DialogHeader>
      <div className="border-2 px-4 py-8 border-muted rounded-xl flex flex-col items-center justify-center p-4">
        <QRCode data={checkinCode} className="size-60" />
      </div>
      <DialogFooter>
        <div className="flex flex-1 items-center ml-2 font-mono text-2xl tracking-widest text-primary/80 justify-center">
          {checkinCode}
        </div>
      </DialogFooter>
    </DialogContent>
  );
}
