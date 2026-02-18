import { HashLoader } from 'react-spinners/esm';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../ui/dialog';

export function KycPendingDialogView() {
  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>等待身份认证结果</DialogTitle>
        <DialogDescription>
          <p>认证页面已打开。正在等待认证服务器回传数据...</p>
          <div className="flex justify-center my-12">
            <HashLoader color="#e0e0e0" size={100} />
          </div>
        </DialogDescription>
      </DialogHeader>
    </DialogContent>
  );
}
