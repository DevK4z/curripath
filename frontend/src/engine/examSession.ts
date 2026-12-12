// Tách khỏi examGrading để trang chính kiểm tra được phiên thi mà không phải tải cả ngân hàng đề.
export const EXAM_SESSION_KEY = 'codelens.exam-session.v1';

/** Có vẻ còn phiên thi chưa nộp. Phòng thi mới kiểm tra đầy đủ (loadSession). */
export function hasOpenExam(): boolean {
  try {
    const s = JSON.parse(window.localStorage.getItem(EXAM_SESSION_KEY) ?? 'null');
    return !!s && typeof s.endsAt === 'number' && typeof s.submittedAt !== 'number';
  } catch { return false; }
}
