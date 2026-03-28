import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { QRCode } from '../ui/shadcn-io/qr-code';

export function CheckinQrDialogView({
  checkinCode,
  isLoading = false,
}: {
  checkinCode?: string;
  isLoading?: boolean;
}) {
  return (
    <DialogContent className="max-h-[calc(100vh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[26rem] overflow-y-auto p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle>签到码</DialogTitle>
        <DialogDescription>
          请工作人员扫描下面的二维码为你签到。
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col items-center justify-center rounded-xl border-2 border-muted px-3 py-5 sm:px-4 sm:py-8">
        <div className="rounded-lg bg-white p-3">
          <QRCode data={checkinCode ?? 'welcome to join the conference'} background="#ffffff" foreground="#000000" className={`size-52 sm:size-60 ${isLoading ? 'blur-sm' : ''}`} />
        </div>
      </div>
      <DialogFooter className="sm:justify-center">
        <div className="flex w-full items-center justify-center break-all px-2 text-center font-mono text-lg tracking-[0.25em] text-primary/80 sm:text-2xl">
          {isLoading ? '加载中...' : checkinCode}
        </div>
      </DialogFooter>
    </DialogContent>
  );
}
