import { HatGlasses } from 'lucide-react';
import { Button } from '../ui/button';
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';

export function NicknameNeededDialogView({ onAction }: { onAction: () => void }) {
  return (
    <DialogContent
      showCloseButton={false}
    >
      <DialogHeader>
        <DialogTitle>请先填写昵称</DialogTitle>
        <DialogDescription>
          如要加入活动，请先于「个人资料」页面填写昵称。
          <div className="flex justify-center my-12">
            <HatGlasses size={100} className="stroke-[1.5]" />
          </div>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onAction}>去填写</Button>
      </DialogFooter>
    </DialogContent>
  );
}
