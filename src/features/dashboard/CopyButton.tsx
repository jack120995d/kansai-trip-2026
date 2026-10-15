import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { Button, IconButton, toast } from '@/ui';
import { copyText, selectNodeText } from './clipboard';

/**
 * 複製按鈕。複製成功顯示 toast；失敗時選取 getTarget() 回傳的元素文字並提示長按複製。
 * 有 children 時畫成文字按鈕，沒有則畫成圖示按鈕（label 當無障礙名稱）。
 */
export function CopyButton({
  text,
  label,
  getTarget,
  children,
  doneMessage = '已複製',
}: {
  text: string;
  label: string;
  getTarget: () => HTMLElement | null;
  children?: ReactNode;
  doneMessage?: string;
}) {
  const run = async () => {
    if (await copyText(text)) {
      toast(doneMessage, 'success');
    } else {
      selectNodeText(getTarget());
      toast('這個瀏覽器不能自動複製，文字已選取，請長按後選「拷貝」', 'info');
    }
  };
  if (children) {
    return (
      <Button icon={<Copy />} onClick={run}>
        {children}
      </Button>
    );
  }
  return <IconButton label={label} icon={<Copy />} variant="secondary" onClick={run} />;
}
