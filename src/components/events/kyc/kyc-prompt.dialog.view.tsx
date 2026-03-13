import { Button } from '../../ui/button';
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../ui/dialog';

export function KycPromptDialogView({ next }: { next: () => void }) {
  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>需要身份认证</DialogTitle>
        <DialogDescription className="prose text-left [&_li]:text-left [&_p]:text-left [&_ul]:pl-5">
          <p>为了确保会议的安全性及合规性，我们需要对参会者进行实名认证。</p>
          <p>您的个人隐私对我们至关重要：</p>
          <ul>
            <li>数据加密：您的所有个人敏感信息均会通过 AES-256 标准进行强加密存储。</li>
            <li>用途限制：收集的信息仅用于本次活动的身份核实，不会用于任何商业用途。</li>
            <li>按时销毁：所有身份证明文件及关联的敏感原始数据将在活动完成后最多 30 天内从服务器中彻底删除。</li>
          </ul>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={next}>下一步</Button>
      </DialogFooter>
    </DialogContent>
  );
}
