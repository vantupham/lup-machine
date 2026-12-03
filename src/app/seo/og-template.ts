/**
 * Khuôn HTML của ảnh xem trước 1200×630 (chỉ dùng khi dựng ảnh bằng scripts/build-og-images.mjs).
 * Cùng phong cách "Sổ tay phòng thí nghiệm" của trang: nền giấy kẻ ô, tiêu đề chữ có chân, chữ đơn cách,
 * xanh thương hiệu; logo mạng nút vẽ lại cỡ lớn bên phải. Font lấy từ hệ điều hành như trang web.
 */
import { escapeHtml } from './head';
import { OG_HEIGHT, OG_WIDTH, type OgCard } from './og';

/** Cỡ chữ tiêu đề theo độ dài để luôn vừa tối đa 3 dòng trong cột chữ (620 px, không đè hình mạng nút bên phải). */
export function headlineSize(headline: string): number {
  if (headline.length <= 28) return 76;
  if (headline.length <= 48) return 64;
  return 54;
}

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="56" height="56"><rect width="64" height="64" rx="14" fill="#1d4ed8"/><circle cx="20" cy="22" r="6" fill="#fff"/><circle cx="44" cy="22" r="6" fill="#fff"/><circle cx="20" cy="44" r="6" fill="#fff"/><circle cx="44" cy="44" r="6" fill="#93c5fd"/><path d="M20 22L44 44M44 22L20 44M20 22H44M20 44H44" stroke="#fff" stroke-width="2.5" opacity=".8"/></svg>`;

/** Mạng nút cỡ lớn (trang trí), cùng hình với logo. */
const NETWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="300" height="300" class="network"><path d="M20 22L44 44M44 22L20 44M20 22H44M20 44H44" stroke="#1d4ed8" stroke-width="1.6" opacity=".35"/><circle cx="20" cy="22" r="5" fill="#1d4ed8"/><circle cx="44" cy="22" r="5" fill="#1d4ed8"/><circle cx="20" cy="44" r="5" fill="#1d4ed8"/><circle cx="44" cy="44" r="5" fill="#0f766e"/></svg>`;

const STYLE = `
*{box-sizing:border-box;margin:0}
html,body{width:${OG_WIDTH}px;height:${OG_HEIGHT}px}
body{position:relative;overflow:hidden;background-color:#f7f5ef;color:#1b2433;
  background-image:linear-gradient(rgb(29 78 216/.07) 1px,transparent 1px),linear-gradient(90deg,rgb(29 78 216/.07) 1px,transparent 1px);
  background-size:30px 30px;font-family:system-ui,'Segoe UI',Roboto,Arial,sans-serif}
.card{position:absolute;left:56px;top:56px;width:1088px;height:518px;background:#fffdf8;border:1.5px solid #d9d4c7;
  border-radius:8px;box-shadow:12px 12px 0 rgb(29 78 216/.16);padding:48px 56px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:16px;font-family:'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif;font-size:34px;font-weight:700}
.kicker{margin-top:40px;font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:26px;color:#0f766e}
.headline{margin-top:14px;max-width:620px;font-family:'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif;font-weight:700;line-height:1.22;padding-bottom:.12em;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.footer{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;border-top:1.5px solid #d9d4c7;padding-top:22px;
  font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:22px;color:#5b6474}
.handle{color:#1d4ed8;font-weight:700;font-size:26px}
.network{position:absolute;right:56px;top:130px}
`;

export function ogTemplateHtml(card: OgCard, handle: string): string {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${STYLE}</style></head><body>
<div class="card">
  ${NETWORK}
  <div class="brand">${LOGO}<span>LUP Machine</span></div>
  <p class="kicker">${escapeHtml(card.kicker)}</p>
  <h1 class="headline" style="font-size:${headlineSize(card.headline)}px">${escapeHtml(card.headline)}</h1>
  <div class="footer"><span>${escapeHtml(card.footer)}</span><span class="handle">${escapeHtml(handle)}</span></div>
</div>
</body></html>`;
}
