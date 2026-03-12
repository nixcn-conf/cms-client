import { IconScan } from '@tabler/icons-react';
import { SidebarMenuButton, SidebarMenuItem } from '../ui/sidebar';

export function CheckinScannerNavSkeleton() {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton tooltip="扫码签到">
        <IconScan />
        <span>扫码签到</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
