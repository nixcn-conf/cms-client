import { Scanner } from '@yudiel/react-qr-scanner';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../ui/input-otp';

export function CheckinScannerDialogView({ onScan }: { onScan: (value: string) => void }) {
  return (
    <DialogContent className="max-h-[calc(100vh-1.5rem)] overflow-x-hidden overflow-y-auto p-4 sm:max-w-[38rem] sm:p-6">
      <DialogHeader>
        <DialogTitle>扫描签到码</DialogTitle>
      </DialogHeader>
      <div className="flex flex-col items-center gap-5 sm:gap-6">
        <div className="w-full overflow-hidden rounded-xl border border-border bg-black/95 shadow-sm">
          <div className="mx-auto aspect-square w-full max-w-[32rem] [&_canvas]:h-full [&_canvas]:w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover">
            <Scanner
              onScan={(result) => {
                if (result.length > 0) {
                  onScan(result[0].rawValue);
                }
              }}
              onError={(error) => { throw error; }}
            />
          </div>
        </div>

        <div className="relative w-full flex items-center justify-center">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">
              手动输入
            </span>
          </div>
        </div>

        <InputOTP
          containerClassName="w-full justify-center"
          className="w-full"
          maxLength={6}
          pattern={REGEXP_ONLY_DIGITS}
          onComplete={(value: string) => onScan(value)}
        >
          <InputOTPGroup className="w-full justify-center">
            <InputOTPSlot index={0} className="h-10 w-10 sm:h-12 sm:w-12" />
            <InputOTPSlot index={1} className="h-10 w-10 sm:h-12 sm:w-12" />
            <InputOTPSlot index={2} className="h-10 w-10 sm:h-12 sm:w-12" />
            <InputOTPSlot index={3} className="h-10 w-10 sm:h-12 sm:w-12" />
            <InputOTPSlot index={4} className="h-10 w-10 sm:h-12 sm:w-12" />
            <InputOTPSlot index={5} className="h-10 w-10 sm:h-12 sm:w-12" />
          </InputOTPGroup>
        </InputOTP>
      </div>
    </DialogContent>
  );
}
