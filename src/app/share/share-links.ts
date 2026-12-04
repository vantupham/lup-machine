/**
 * Liên kết chia sẻ dạng URL thường (không tải script của bên thứ ba: đúng CSP, không theo dõi người dùng).
 * Zalo / Messenger không có liên kết chia sẻ công khai không cần SDK → trên điện thoại dùng bảng chia sẻ
 * của máy (Web Share API), trên máy tính dùng "Sao chép link".
 */
export function facebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export function xShareUrl(url: string, text: string): string {
  return `https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/** Trình duyệt có bảng chia sẻ của máy (thường là điện thoại). */
export function canNativeShare(nav: Navigator = navigator): boolean {
  return typeof nav.share === 'function';
}

/** Người dùng tự đóng bảng chia sẻ: không phải lỗi. */
export function isShareAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
