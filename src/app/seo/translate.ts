import type { Translate } from './pages';

/**
 * Hàm dịch tối giản cho lúc build (không có i18next): tra khóa "a.b.c" trong tệp JSON, thay {{tên}}.
 * Khóa thiếu hoặc không phải chuỗi → báo lỗi ngay, để bản build không lặng lẽ in ra tên khóa.
 */
export function createTranslator(dictionary: unknown): Translate {
  return (key, values = {}) => {
    const found = key.split('.').reduce<unknown>((node, part) => (node !== null && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), dictionary);
    if (typeof found !== 'string') throw new Error(`Thiếu chuỗi dịch "${key}"`);
    return found.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
  };
}
