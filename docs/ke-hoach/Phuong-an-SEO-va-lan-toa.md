# Phương án SEO và lan tỏa cho LUP Machine

> Ngày: 2026-12-03 · Kênh mạng xã hội thống nhất: **@lupmachine** (đã đăng ký đủ các nền tảng) · **Đã duyệt phương án A** (giữ GitHub Pages, không tên miền riêng)
> Mục tiêu: (1) giáo viên, học sinh tìm thấy LUP Machine khi tìm về AI/học máy bằng tiếng Việt; (2) mỗi dự án học sinh làm ra đều có thể kéo thêm người mới về trang.

---

## 1. Hiện trạng (rà soát code ngày 2026-12-03)

| # | Vấn đề | Chỗ trong code | Mức độ |
|---|--------|----------------|--------|
| 1 | **Dùng `HashRouter`**: mọi trang đều là `…/lupmachine/#/lessons/…`. Google coi phần sau `#` là cùng một trang → cả trang web chỉ có **1 URL** được lập chỉ mục; mọi link chia sẻ đều ra cùng một bản xem trước. | `src/main.tsx` | Rất nghiêm trọng |
| 2 | **Không có nội dung trong HTML gốc**: `#root` rỗng, `<noscript>` chỉ có một câu. Trình thu thập của Zalo, Facebook, Messenger, TikTok **không chạy JavaScript** → thấy trang trống. | `index.html` | Rất nghiêm trọng |
| 3 | **Không có thẻ Open Graph / Twitter, không có ảnh xem trước** → dán link vào Zalo/Facebook chỉ ra dòng chữ, không có ảnh. | `index.html` | Nghiêm trọng |
| 4 | Tiêu đề trang luôn là `LUP Machine`, không đổi theo trang, không có từ khóa. | `index.html`, không có chỗ nào đặt `document.title` | Nghiêm trọng |
| 5 | Không có `robots.txt`, `sitemap.xml`, `canonical`, dữ liệu có cấu trúc (JSON-LD). | `public/` | Trung bình |
| 6 | Địa chỉ `vantupham.github.io/lupmachine` dài, khó đọc trong video, không bắt đầu bằng "lupmachine" (xử lý ở 3.1 và 5.1). | `vite.config.ts` (`BASE_PATH`), `vi.json` (`outroUrl`, `footer`) | Trung bình |
| 7 | Đường dẫn lẫn tiếng Anh và tiếng Việt: `lessons`, `playground`, `about`, `studio` cạnh `dao-duc`, `giao-vien`, `so-tay`. | `src/app/AppRoutes.tsx` | Thấp (nhưng nên sửa cùng lúc với #1) |
| 8 | Chưa nhắc **@lupmachine** ở đâu cả: chân trang, cuối video, bài đăng gợi ý đều trỏ về link github.io; hashtag chưa có thẻ thương hiệu riêng cho chiến dịch. | `vi.json` → `lecture.share.*`, `lecture.canvas.outroUrl` | Trung bình |
| 9 | Kho GitHub chưa có *topics*, mô tả ngắn. | GitHub repo settings | Thấp |

**Điểm mạnh sẵn có (giữ và tận dụng):** trang tĩnh, nhanh, chạy được khi mất mạng (PWA); `lang="vi"`; nội dung bài học có giấy phép CC BY 4.0; **công cụ làm video bài giảng + ảnh bìa + bài đăng gợi ý** (#95–#102) đã là "động cơ lan tỏa", chỉ cần nối link và thương hiệu cho đúng; không dùng mã theo dõi (rất có lợi khi thuyết phục nhà trường, phụ huynh).

---

## 2. Nguyên tắc

1. **Không đánh đổi quyền riêng tư để lấy số liệu.** Không thêm Google Analytics, pixel Facebook, nút chia sẻ của bên thứ ba (CSP hiện chặn hết, và nên giữ như vậy). Đo bằng công cụ **không cần chèn mã**: Google Search Console, Bing Webmaster, số liệu của chính các kênh @lupmachine.
2. **Mỗi trang công khai = một URL thật, có HTML sẵn nội dung** (tiêu đề, mô tả, đoạn mở đầu) ngay cả khi không chạy JavaScript.
3. **Trang dự án của học sinh không bao giờ được lập chỉ mục** (dữ liệu nằm trong máy, có thể có ảnh của các em).

---

## 3. Phương án kỹ thuật

### 3.1. Địa chỉ trang: chỉ dùng GitHub Pages, không mua tên miền (quyết định 2026-12-03)

**Phương án A (mặc định): giữ `https://vantupham.github.io/lupmachine/`.**
- Không phải chuyển dữ liệu: dự án của học sinh lưu trong trình duyệt (IndexedDB) gắn với địa chỉ trang; giữ nguyên địa chỉ thì không ai mất dự án.
- `BASE_PATH` giữ `/lupmachine/`; `og:image`, `canonical`, sitemap dùng URL tuyệt đối với tiền tố này.
- Hạn chế: không đặt được `robots.txt` (máy tìm kiếm chỉ đọc `robots.txt` ở gốc `vantupham.github.io/`, thuộc kho khác) → xử lý ở 3.5; địa chỉ dài, không có chữ "lupmachine" ở đầu → bù bằng mã QR (mục 5.1).

**Phương án B (tùy chọn, vẫn miễn phí trên GitHub): tổ chức GitHub `lupmachine` → `https://lupmachine.github.io/`.**
- Tạo tổ chức (organization) `lupmachine` (tên còn trống ngày 2026-12-03), chuyển kho sang và đặt tên kho `lupmachine.github.io` → trang chạy ở gốc.
- Được: địa chỉ khớp @lupmachine, ngắn, tự đặt `robots.txt`, `BASE_PATH = '/'`.
- Mất: đổi địa chỉ → học sinh không thấy dự án cũ (xem mục 8); link cũ `vantupham.github.io/lupmachine` không tự chuyển (GitHub chỉ chuyển hướng git, không chuyển hướng Pages) → phải giữ một trang chuyển hướng ở địa chỉ cũ.
- Nếu chọn B thì làm **trước** S2 để chỉ đổi URL một lần.

### 3.2. Bỏ `HashRouter`, chuyển sang URL thật

- `HashRouter` → `BrowserRouter basename="/lupmachine"` (lấy từ `import.meta.env.BASE_URL`, không viết cứng).
- **Đổi tên đường dẫn sang tiếng Việt không dấu luôn trong lần này** (đổi sau sẽ mất thứ hạng đã có):

  | Hiện tại | Mới |
  |----------|-----|
  | `#/` | `/` |
  | `#/lessons`, `#/lessons/:id` | `/bai-hoc`, `/bai-hoc/:id` (id bài học vốn đã là tiếng Việt: `ai-hoc-nham`, `bac-si-cay-trong`…) |
  | `#/lessons/:id/phieu-bai-tap` | `/bai-hoc/:id/phieu-bai-tap` |
  | `#/playground`, `#/playground/:algo` | `/thu-nghiem`, `/thu-nghiem/:slug`: `knn`, `cay-quyet-dinh`, `hoi-quy-tuyen-tinh`, `gradient-descent`, `phan-cum-k-means`, `mang-no-ron` (giữ từ tiếng Anh người học hay tìm) |
  | `#/about` | `/gioi-thieu` |
  | `#/giao-vien`, `#/dao-duc` | giữ nguyên |
  | `#/studio…` | `/studio…` (giữ — là tên sản phẩm; **không lập chỉ mục**) |

- **Link cũ vẫn chạy:** `legacyHashToPath` (`src/app/legacy-hash.ts`) chạy trong `main.tsx` trước khi vẽ trang, đổi `#/lessons/x` → `/bai-hoc/x` bằng `history.replaceState` (dùng chung bảng đường dẫn `src/app/paths.ts`, không cần script riêng). Quan trọng vì giáo viên đã gửi link cũ qua Zalo, và video cũ đã in link.
- **GitHub Pages không có rewrite:** trang công khai sẽ được tạo sẵn thành thư mục (mục 3.3) nên trả mã 200; các đường dẫn động (`/studio/:projectId`) dùng `404.html` (bản sao `index.html`) để app tự mở — mã 404 ở đây lại đúng ý (không muốn lập chỉ mục).
- Cập nhật service worker (`build/service-worker.ts`) để điều hướng ngoại tuyến trả về `index.html` cho mọi đường dẫn trong phạm vi.

### 3.3. Tạo HTML tĩnh cho từng trang công khai lúc build (prerender)

Phương án đề xuất — **nhẹ, ít rủi ro**: một plugin Vite chạy sau build, với mỗi trang công khai sinh `dist/<duong-dan>/index.html` gồm:

- `<title>`, `meta description`, `canonical`, Open Graph, Twitter Card, JSON-LD riêng của trang;
- nội dung tĩnh (H1, mô tả, danh sách liên kết) lấy **từ chính dữ liệu nội dung** (`src/content/lessons/*.ts`, `src/features/playground/catalog.ts`, `vi.json`), đặt trong **`<noscript>`** (không đặt trong `#root`: tránh nháy nội dung và xô lệch bố cục CLS khi app vẽ đè; Google chạy JavaScript nên đọc nội dung thật, Zalo/Facebook chỉ đọc thẻ meta). *Đã làm ở PR S3.*

Không chọn SSR/SSG đầy đủ (render toàn bộ React ở build) vì cây component kéo theo TensorFlow.js, Dexie, canvas — chi phí cao, lợi ích SEO không hơn bao nhiêu. Có thể xem lại sau.

Trong app: thêm hook `usePageMeta({ title, description })` để đổi `document.title` khi chuyển trang (giúp tab trình duyệt, lịch sử, và Google khi có chạy JS).

**Mẫu tiêu đề:** `{Tên trang} – LUP Machine` · trang chủ: `LUP Machine – Tự dạy máy học ngay trên trình duyệt, cho học sinh`.
Mô tả 120–155 ký tự, có từ khóa chính + lợi ích ("miễn phí, không cần tài khoản, dữ liệu không rời máy").

### 3.4. Ảnh xem trước khi chia sẻ (og:image)

- Kích thước 1200×630, **PNG/JPG** (Zalo, Facebook không nhận SVG), dưới 300 KB.
- Một ảnh chung + một ảnh cho mỗi bài học và mỗi thuật toán thử nghiệm (có tên bài, hình minh họa, logo, chữ `LUP Machine · @lupmachine` + mã QR).
- Dựng bằng `node scripts/build-og-images.mjs` (Playwright, đã có trong devDependencies) và commit vào `public/og/` — không dựng lúc deploy vì job deploy không cài Chromium; kiểm thử `tests/build/og-files.test.ts` bảo đảm đủ ảnh. *Đã làm ở PR S4b.*
- Kiểm tra bằng Facebook Sharing Debugger và dán thử vào Zalo.

### 3.5. robots.txt, sitemap.xml, dữ liệu có cấu trúc

- **Phương án A:** không có `robots.txt` riêng (tệp ở `/lupmachine/robots.txt` bị bỏ qua). Thay bằng:
  - `<meta name="robots" content="noindex">` trên mọi trang `/studio/…` động và `404.html`;
  - `sitemap.xml` đặt tại `/lupmachine/sitemap.xml`, **gửi trực tiếp trong Google Search Console** (không cần robots.txt).
  - *Tùy chọn:* tạo kho `vantupham/vantupham.github.io` chỉ chứa `robots.txt` trỏ tới sitemap.
- **Phương án B:** `robots.txt` ở gốc: cho phép tất cả, `Disallow: /studio/`, trỏ tới sitemap.
- `sitemap.xml` sinh lúc build từ đúng danh sách trang đã prerender (một nguồn duy nhất, không lệch nhau). *Đã làm ở PR S4a, cùng tệp xác minh Search Console `public/google2af940904a377061.html`.*
- JSON-LD:
  - Trang chủ: `Organization` (tên, logo, `sameAs` = các trang @lupmachine) + `WebApplication` (`applicationCategory: EducationalApplication`, `isAccessibleForFree: true`, `offers.price: 0`, `inLanguage: vi`).
  - Bài học: `LearningResource` (`educationalLevel`: THCS/THPT, `license`: CC BY 4.0, `timeRequired`, `teaches`) + `BreadcrumbList`.
  - Trang thử nghiệm thuật toán: `LearningResource` + `BreadcrumbList`.
  - Trang hỏi đáp (mục 4): `FAQPage`.

### 3.6. Hiệu năng (Core Web Vitals)

Đã tốt (TensorFlow.js chỉ tải khi cần). Kiểm tra lại LCP trang chủ sau prerender trên điện thoại Android tầm trung qua 4G — đây là thiết bị phổ biến của học sinh. Đặt ngưỡng: LCP < 2,5 s, CLS < 0,1, INP < 200 ms.

---

## 4. Nội dung và từ khóa

Người tìm chính là **giáo viên** (tìm giáo án, công cụ dạy) và **học sinh** (tìm "X là gì", làm dự án STEM). Mỗi nhóm từ khóa gắn với một loại trang đã có sẵn:

| Nhóm từ khóa (ví dụ) | Trang đích | Ghi chú |
|----------------------|-----------|---------|
| dạy AI cho học sinh, công cụ dạy trí tuệ nhân tạo THCS/THPT, AI không cần code | Trang chủ, `/giao-vien` | Nhấn: miễn phí, tiếng Việt, không tài khoản, chạy offline |
| giáo án AI lớp 6…12, phiếu bài tập trí tuệ nhân tạo, bài giảng học máy | `/bai-hoc/:slug`, `…/phieu-bai-tap` | Thêm: lớp phù hợp, thời lượng, mục tiêu, liên hệ chương trình GDPT (cần đối chiếu văn bản của Bộ GD&ĐT về giáo dục AI phổ thông) |
| KNN là gì, cây quyết định là gì, k-means trực quan, gradient descent minh họa, mạng nơ-ron đơn giản | `/thu-nghiem/:algo` | **Giá trị SEO cao nhất**: câu hỏi phổ biến, ít trang tiếng Việt có minh họa tương tác. Thêm 300–600 chữ giải thích dưới phần tương tác. *Đã làm ở PR S5 (docs/ke-hoach/S5-giai-thich-thuat-toan.md).* |
| nhận diện hình ảnh, âm thanh, tư thế không cần code; Teachable Machine tiếng Việt | `/studio` (trang giới thiệu, không phải dự án) | Có thể làm trang so sánh trung thực "LUP Machine và Teachable Machine" |
| thiên lệch dữ liệu, đạo đức AI cho học sinh | `/dao-duc` | |
| thuật ngữ: dữ liệu huấn luyện, độ chính xác, quá khớp… | `/thuat-ngu` (mới) | Tận dụng bảng thuật ngữ `TermText` (#105). *Đã làm ở PR S6: một trang có neo cho từng thuật ngữ thay vì mỗi thuật ngữ một trang (trang 2 câu quá mỏng).* |
| câu hỏi thường gặp (có an toàn không, có cần mạng không, dùng trên điện thoại được không) | `/hoi-dap` (mới) | `FAQPage`. *Đã làm ở PR S6.* |

Quy tắc viết: mỗi trang một H1 duy nhất chứa từ khóa chính; đoạn đầu trả lời thẳng câu hỏi; ảnh có `alt` tiếng Việt; liên kết nội bộ chéo (bài học ↔ thuật toán ↔ thuật ngữ).

---

## 5. Lan tỏa (viral)

### 5.1. Vòng lan tỏa chính — tận dụng tính năng video đã có

```
Học sinh làm dự án → xuất video bài giảng (có ảnh bìa, bài đăng gợi ý)
   → đăng TikTok / Facebook / YouTube, gắn @lupmachine + #LUPMachine
   → người xem thấy mã QR / link trong bài đăng → tự làm thử → làm video của mình
```

Việc cần sửa:
- Cảnh cuối video và ảnh bìa: địa chỉ GitHub dài, khó đọc trong 2 giây → thêm **mã QR** trỏ về trang, kèm dòng chữ "Tìm: LUP Machine" và `@lupmachine`. Mã QR sinh ngay trong máy (thư viện nhỏ hoặc tự viết, không gọi dịch vụ ngoài). Bài đăng gợi ý giữ link đầy đủ (bấm được).
- Bài đăng gợi ý tách theo nền tảng: TikTok (ngắn, 3–5 hashtag), Facebook (dài, có ghi công), YouTube (mô tả có mốc thời gian theo cảnh). *PR S7: một bài đăng dùng chung (ghi công CC BY phải đi kèm ở mọi nền tảng) + mục mốc thời gian YouTube; mã QR ở cảnh kết; @lupmachine ở bìa, cảnh kết, bài đăng.*
- Hashtag cố định: `#LUPMachine` + hashtag thử thách theo đợt (ví dụ `#ThuThachLUP`), bớt hashtag quá chung như `#AI` (bị chìm).
- Link trong video trỏ tới trang có **nút "Tự làm thử" mở thẳng dự án mẫu cùng loại** (route `studio/moi/:typeSlug` đã có) → giảm số bước từ xem đến làm.

### 5.2. Chia sẻ trong app (không gửi dữ liệu đi đâu)

- Nút **"Chia sẻ"** trên trang bài học, thử nghiệm, và trang kết quả: dùng Web Share API (trên điện thoại mở thẳng Zalo/Messenger), dự phòng là "Sao chép link" + link chia sẻ dạng URL thường của Facebook (chỉ là thẻ `<a>`, không tải script).
- *Đã làm ở PR S8: nút Chia sẻ, thẻ kết quả (không ghi tên dự án vì có thể chứa họ tên học sinh), chân trang có các kênh @lupmachine.*
- **Thẻ kết quả** (ảnh PNG tạo ngay trong máy, như ảnh bìa video): "Mình vừa dạy máy phân biệt lá đậu khỏe/bệnh, đúng 92%" + logo + `@lupmachine` + mã QR. Giữ danh sách kiểm tra quyền riêng tư (không mặt, không tên) như video.
- Link thử thách: `/thu-thach/:slug` — trang công khai mô tả thử thách + nút mở dự án mẫu. Đây là thứ học sinh chia sẻ, **không phải dự án của các em**.

### 5.3. Cho giáo viên nhúng và trích dẫn (tạo liên kết ngược)

- Trang thử nghiệm thuật toán có chế độ nhúng `?nhung=1` (ẩn đầu trang, chân trang có link về) để giáo viên nhúng vào blog, Google Sites, LMS.
- Phiếu bài tập in ra có QR + link về bài học.
- Hộp "Trích dẫn / ghi công" (CC BY 4.0) trên mỗi bài học — giáo viên dùng lại sẽ để link về.

### 5.4. Kênh @lupmachine

| Kênh | Vai trò | Nội dung chính |
|------|---------|----------------|
| TikTok @lupmachine | Kéo học sinh | Video 15–45 s "máy học thế nào", đăng lại video học sinh (xin phép) |
| YouTube @lupmachine | Tìm kiếm dài hạn (YouTube là công cụ tìm kiếm thứ hai) | Hướng dẫn từng bài, Shorts cắt từ TikTok; mô tả có link + từ khóa |
| Facebook @lupmachine (Trang + Nhóm "Giáo viên dạy AI cùng LUP Machine") | Cộng đồng giáo viên | Giáo án, chia sẻ kinh nghiệm lớp học, thông báo thử thách |
| Zalo OA LUP Machine | Kênh giáo viên — phụ huynh tại Việt Nam | Thông báo bài mới (Zalo OA không có @handle; dùng tên "LUP Machine" + link) |
| Instagram / Threads / X @lupmachine | Giữ tên, đăng lại | Không ưu tiên |
| GitHub `vantupham/lupmachine` | Uy tín kỹ thuật, liên kết ngược | Thêm topics, mô tả, link trang |

Đồng bộ: cùng ảnh đại diện, cùng tên "LUP Machine", cùng link về trang GitHub Pages. Thêm biểu tượng các kênh vào chân trang và vào `sameAs` (JSON-LD). **Cần xác nhận @lupmachine đã được đăng ký trên từng nền tảng** trước khi đưa link vào code.

### 5.5. Nguồn liên kết ngược

Diễn đàn và nhóm giáo viên Tin học, trang tài nguyên giáo viên, cuộc thi STEM/KHKT cấp trường-tỉnh, danh sách "awesome" về giáo dục AI trên GitHub, bài giới thiệu trên báo giáo dục. Ưu tiên chất lượng hơn số lượng.

### 5.6. An toàn cho trẻ em

Học sinh THCS phần lớn dưới tuổi tối thiểu của mạng xã hội. Mọi lời kêu gọi đăng bài hướng tới **giáo viên/phụ huynh đăng thay**, giữ danh sách kiểm tra quyền riêng tư, và kênh @lupmachine chỉ đăng lại khi có đồng ý bằng văn bản.

---

## 6. Đo lường (không chèn mã theo dõi)

- **Google Search Console**: thuộc tính kiểu *tiền tố URL* `https://vantupham.github.io/lupmachine/`, xác minh bằng tệp HTML Google cấp (đặt vào `public/`, không phải mã theo dõi). **Bing Webmaster Tools**: nhập thẳng từ Search Console. Theo dõi: số trang được lập chỉ mục, lượt hiển thị, CTR theo nhóm từ khóa.
- Số liệu của các kênh @lupmachine; đếm bài có `#LUPMachine`.
- Mục tiêu 3 tháng sau khi xong giai đoạn 1: 100% trang công khai được lập chỉ mục; lọt top 10 cho ít nhất 5 từ khóa "X là gì" của trang thử nghiệm.

---

## 7. Lộ trình (mỗi dòng = một PR)

| Giai đoạn | PR | Nội dung | Phụ thuộc |
|-----------|----|----------|-----------|
| **0 – Quyết định** | — | Chọn phương án A hay B (mục 3.1), xác nhận các tài khoản @lupmachine | — |
| **1 – Nền móng** | S1 | *Chỉ khi chọn B:* chuyển kho sang tổ chức `lupmachine`, `BASE_PATH = '/'`, trang chuyển hướng ở địa chỉ cũ, cập nhật link trong `vi.json`/`en.json`, `package.json`. *Chọn A: bỏ qua PR này* | 0 |
| | S2 | `BrowserRouter` + đường dẫn tiếng Việt + `hash-redirect.js` + `404.html` + service worker | S1 |
| | S3 | Plugin prerender: HTML tĩnh từng trang, meta/OG/canonical/JSON-LD, `usePageMeta` | S2 |
| | S4 | `robots.txt`, `sitemap.xml` sinh lúc build; ảnh OG sinh bằng Playwright | S3 |
| **2 – Nội dung** | S5 | Phần giải thích dưới mỗi trang thử nghiệm; mô tả bài học (lớp, thời lượng, mục tiêu) | S3 |
| | S6 | `/thuat-ngu/:term`, `/hoi-dap` | S3 |
| **3 – Lan tỏa** | S7 | Video & bài đăng: link mới, @lupmachine, bài đăng theo nền tảng, nút "Tự làm thử" | S1 |
| | S8 | Nút Chia sẻ (Web Share API), thẻ kết quả PNG, chân trang có các kênh | S3 |
| | S9 | `/thu-thach/:slug`, chế độ nhúng, QR trên phiếu bài tập | S3 |
| **Ngoài code** | — | Search Console, Bing; topics GitHub; lịch đăng bài các kênh | S1 |

Mỗi PR có kiểm thử: kiểm thử đơn vị cho sinh meta/sitemap/slug; E2E kiểm tra từng trang công khai trả HTML có `<title>`, `og:image` đúng, link cũ dạng `#/` chuyển đúng chỗ.

---

## 8. Rủi ro

| Rủi ro | Cách xử lý |
|--------|-----------|
| Link `#/…` cũ (trong video, tin nhắn Zalo) bị hỏng | `hash-redirect.js` + E2E cho từng đường dẫn cũ |
| Dữ liệu IndexedDB gắn với *origin* | **Phương án A: không có rủi ro này** (địa chỉ giữ nguyên; `HashRouter` → `BrowserRouter` vẫn cùng origin). **Phương án B:** giữ bản app cũ chạy ở `vantupham.github.io/lupmachine` thêm 1–2 học kỳ với thông báo "Hãy xuất dự án (.lup) rồi mở ở lupmachine.github.io", sau đó mới thay bằng trang chuyển hướng |
| Nội dung tĩnh và app lệch nhau | Prerender lấy từ cùng tệp nội dung, có kiểm thử |
| Trang dự án bị lập chỉ mục | `Disallow: /studio/` + `noindex` trên trang studio động |
