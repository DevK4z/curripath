import { Component, Suspense, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

/**
 * Bọc phần được nạp sau (React.lazy). Không tải được (mất mạng, hoặc web vừa cập nhật nên tệp cũ không còn)
 * thì chỉ phần đó báo lỗi; code đang viết ở trang chính vẫn còn.
 */
export class LazyBoundary extends Component<{ children: ReactNode; what: string; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    const { children, what, onClose } = this.props;
    const box = 'fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4';
    const card = 'max-w-md rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-primary)] p-6 flex flex-col gap-4';
    if (this.state.failed) return (
      <div className={box} role="alertdialog" aria-label={`Không mở được ${what}`}>
        <div className={card}>
          <p>Không mở được {what}. Có thể mạng bị ngắt hoặc web vừa được cập nhật. Hãy sao chép code chưa lưu rồi tải lại trang.</p>
          <div className="flex justify-end gap-3">
            <button onClick={() => { this.setState({ failed: false }); onClose(); }} className="px-4 py-2 rounded border border-[var(--border)]">Đóng</button>
            <button onClick={() => window.location.reload()} className="px-4 py-2 rounded bg-[var(--accent)] text-white">Tải lại trang</button>
          </div>
        </div>
      </div>
    );
    return <Suspense fallback={<div className={box} role="status"><div className={card}><p className="flex items-center gap-2"><LoaderCircle className="animate-spin" /> Đang mở {what}…</p></div></div>}>{children}</Suspense>;
  }
}
