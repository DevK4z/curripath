// Chạy trong Safe Exam Browser (SEB): SEB tự khóa máy ở chế độ kiosk (toàn màn hình, chặn chuyển ứng dụng,
// chặn phím tắt hệ thống), nên phòng thi không cần — và trong SEB thường không thể — gọi Fullscreen API.
// Nhận diện bằng JavaScript API mà SEB 3.x tiêm vào trang (window.SafeExamBrowser) hoặc đuôi "SEB/<phiên bản>"
// SEB thêm vào User-Agent. Cả hai đều do máy thí sinh cung cấp: đây là để phòng thi chạy đúng trong SEB,
// không phải bằng chứng chống gian lận (muốn chắc chắn phải kiểm tra Browser Exam Key ở máy chủ).

export interface SebHost {
  navigator?: { userAgent?: string };
  SafeExamBrowser?: { version?: string } | unknown;
}

const SEB_UA = /\bSEB\/(\d[\w.]*)/;

export function isSafeExamBrowser(host: SebHost | undefined = typeof window === 'undefined' ? undefined : window as unknown as SebHost): boolean {
  if (!host) return false;
  return !!host.SafeExamBrowser || SEB_UA.test(host.navigator?.userAgent ?? '');
}

/** Phiên bản SEB nếu biết được, ví dụ "3.7.3". */
export function sebVersion(host: SebHost | undefined = typeof window === 'undefined' ? undefined : window as unknown as SebHost): string | null {
  if (!host) return null;
  const api = host.SafeExamBrowser as { version?: unknown } | undefined;
  if (api && typeof api.version === 'string' && api.version) return api.version.replace(/^SEB_\w+_/, '');
  return SEB_UA.exec(host.navigator?.userAgent ?? '')?.[1] ?? null;
}

/**
 * Trang mà khi được mở, SEB tự thoát (khóa quitURL trong tệp cấu hình seb/codelens.seb). Phải khớp đúng
 * từng ký tự với quitURL trong tệp đó.
 */
export const SEB_QUIT_URL = 'https://devk4z.github.io/codelens/seb-quit.html';
