import { IconScan } from '@tabler/icons-react';
import { useState } from 'react';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { CheckinScannerDialogView } from './checkin-scanner.dialog.view';

interface CheckinScannerNavViewProps {
  onScan: (code: string) => void;
  isPending: boolean;
}

export function CheckinScannerNavView({ onScan, isPending }: CheckinScannerNavViewProps) {
  const [open, setOpen] = useState(false);

  const handleScan = (value: string) => {
    if (isPending)
      return;

    if (!/^\d{6}$/.test(value)) {
      return;
    }

    onScan(value);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <SidebarMenuItem>
        <DialogTrigger asChild>
          <SidebarMenuButton tooltip="扫码签到">
            <IconScan />
            <span>扫码签到</span>
          </SidebarMenuButton>
        </DialogTrigger>
      </SidebarMenuItem>
      <CheckinScannerDialogView onScan={handleScan} />
    </Dialog>
  );
}
