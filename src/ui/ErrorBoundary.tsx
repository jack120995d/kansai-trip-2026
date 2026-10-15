import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from './Button';
import s from './ui.module.css';

interface Props {
  /** 顯示在錯誤畫面上的區塊名稱，例：「記帳」 */
  area: string;
  children: ReactNode;
  /** 變更時自動重置（例如切換分頁） */
  resetKey?: unknown;
}

interface State {
  error: Error | null;
}

/** 單一頁面出錯時只影響該頁，其他分頁照常使用 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.area}]`, error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className={s.crash} role="alert">
        <h2>「{this.props.area}」暫時無法顯示</h2>
        <p>其他分頁不受影響，你的資料也還在。可以先重試；如果一直出現，到設定匯出備份後重設資料。</p>
        <pre>{this.state.error.message}</pre>
        <div className={s.crashActions}>
          <Button variant="primary" icon={<RotateCcw />} onClick={() => this.setState({ error: null })}>
            重試
          </Button>
          <Button onClick={() => window.location.reload()}>重新載入頁面</Button>
        </div>
      </div>
    );
  }
}
