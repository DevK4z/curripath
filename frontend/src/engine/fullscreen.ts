import { isSafeExamBrowser } from './seb';

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

export const fullscreenElement = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;

// Trong Safe Exam Browser cửa sổ đã bị khóa toàn màn hình (kiosk) và Fullscreen API thường không có,
// nên coi như luôn đang toàn màn hình và không theo dõi việc thoát toàn màn hình.
export const IN_SEB = isSafeExamBrowser();
export const inFullscreen = () => IN_SEB || !!fullscreenElement();
export async function enterFullscreen(): Promise<boolean> {
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else return false;
    // Chromium: giữ phím Esc để thoát thay vì nhấn một lần (giảm thoát nhầm).
    try { await (navigator as Navigator & { keyboard?: { lock: (k: string[]) => Promise<void> } }).keyboard?.lock(['Escape']); } catch { /* optional */ }
    return !!fullscreenElement();
  } catch { return false; }
}

export async function leaveFullscreen() {
  try {
    if (!fullscreenElement()) return;
    if (document.exitFullscreen) await document.exitFullscreen();
    else await (document as FsDoc).webkitExitFullscreen?.();
  } catch { /* already left */ }
}
