<div align="center">

<img src="public/og/trang-chu.png" alt="LUP Machine – Tự dạy máy học ngay trên trình duyệt" width="720">

# LUP Machine

**Phòng thí nghiệm AI minh bạch trên trình duyệt cho học sinh THCS và THPT**

*Đừng chỉ xem AI đoán đúng. Hãy nhìn nó làm thế nào.*

[![CI](https://github.com/vantupham/lupmachine/actions/workflows/ci.yml/badge.svg)](https://github.com/vantupham/lupmachine/actions/workflows/ci.yml)
[![Deploy](https://github.com/vantupham/lupmachine/actions/workflows/deploy.yml/badge.svg)](https://github.com/vantupham/lupmachine/actions/workflows/deploy.yml)
[![Mã nguồn: MIT](https://img.shields.io/badge/m%C3%A3%20ngu%E1%BB%93n-MIT-blue.svg)](LICENSE)
[![Nội dung: CC BY 4.0](https://img.shields.io/badge/n%E1%BB%99i%20dung-CC%20BY%204.0-lightgrey.svg)](CONTENT_LICENSE.md)

**[Dùng ngay](https://vantupham.github.io/lupmachine/)** · [Bài học](https://vantupham.github.io/lupmachine/bai-hoc/) · [Hỏi đáp](https://vantupham.github.io/lupmachine/hoi-dap/) · [Báo lỗi / góp ý](https://github.com/vantupham/lupmachine/issues/new/choose) · [English](#english)

</div>

---

LUP Machine cho học sinh tự huấn luyện mô hình học máy bằng dữ liệu của chính mình: ảnh, âm thanh, tư thế, câu chữ tiếng Việt hay bảng số. Sau đó học sinh **mở nắp từng bước** để thấy máy đã làm gì: dữ liệu biến thành con số ra sao, mô hình học như thế nào, nó nhìn vào đâu và vì sao nó đoán sai.

Mọi thứ chạy trong trình duyệt. Không cần cài đặt, không cần tài khoản, dữ liệu không rời khỏi máy.

## Vì sao có LUP Machine

Các công cụ học máy không cần lập trình giúp học sinh tạo được mô hình rất nhanh, nhưng thường dừng ở câu trả lời "đúng" hoặc "sai". LUP Machine được xây dựng để lớp học đi thêm một bước: **hiểu vì sao**.

| | |
|---|---|
| 🔒 **Dữ liệu ở lại trên máy** | Không máy chủ, không tài khoản, không công cụ theo dõi. Xem [Chính sách quyền riêng tư](PRIVACY.md). |
| 🔬 **Nói thật về AI** | Mỗi hình minh họa ghi rõ là *chính xác* hay *xấp xỉ*, kèm cách nó được tạo ra. Thuật toán tự cài đặt được đối chiếu với scikit-learn và NumPy. |
| 🏫 **Làm cho lớp học Việt Nam** | Giao diện và nội dung tiếng Việt, hai mức *Khám phá* (THCS) và *Chuyên sâu* (THPT), chạy được trên máy yếu và khi mất mạng. |
| 🧩 **Mở và miễn phí** | Mã nguồn MIT, nội dung bài học CC BY 4.0. Giáo viên được dùng, chỉnh sửa và chia sẻ lại. |

## Tính năng

### Xưởng mô hình

Năm loại dữ liệu, mỗi loại đi qua đủ 6 bước: thu dữ liệu, kiểm tra dữ liệu, biểu diễn, huấn luyện, đánh giá, dùng thử.

- **Ảnh:** tải tệp hoặc chụp webcam. Kính hiển vi điểm ảnh, đặc trưng MobileNetV2, bản đồ dữ liệu PCA / UMAP, bản đồ "mô hình nhìn vào đâu" (CAM, che khuất), bên trong mạng CNN.
- **Âm thanh:** thu bằng micro, xem dạng sóng, FFT và ảnh phổ mel; hồi quy logistic hoặc k-NN.
- **Tư thế và bàn tay:** MoveNet và MediaPipe Hand Landmark chạy trên máy. Chỉ lưu tọa độ khớp, không lưu ảnh.
- **Văn bản tiếng Việt:** tách âm tiết, TF-IDF, Naive Bayes, tô màu đóng góp của từng âm tiết.
- **Dữ liệu bảng:** nạp CSV hoặc dán từ Excel / Google Trang tính; cây quyết định, hồi quy logistic, k-NN, hồi quy tuyến tính.

Mỗi lần huấn luyện được ghi vào **nhật ký thí nghiệm** có seed để chạy lại đúng kết quả. Học sinh viết **thẻ mô hình** (mô hình dùng để làm gì, khi nào không nên tin) và có thể **xuất notebook Google Colab** dựng lại đúng mô hình bằng scikit-learn hoặc Keras.

### Học và dạy

- **4 bài học tương tác** kèm phiếu bài tập in được (bản học sinh và bản giáo viên có đáp án): *Máy tính nhìn ảnh thế nào?* · *Dạy máy phân biệt hình* · *AI học nhầm điều gì?* · *AI làm bác sĩ cây trồng*.
- **Sân chơi thuật toán:** k-NN, cây quyết định, hồi quy tuyến tính, gradient descent, k-means, mạng nơ-ron mini, chạy từng bước trên dữ liệu 2D.
- **Phòng đạo đức AI:** thí nghiệm cho thấy dữ liệu thiếu có thể khiến mô hình làm kém với một nhóm.
- **Góc giáo viên:** tạo gói bài tập (`.lupa`), gửi qua Zalo, Drive hay USB; nhận bài nộp (`.lups`) và chấm ngay trên máy, không cần tài khoản.
- **Video bài giảng:** dựng video từ chính dự án của lớp, khổ 16:9 hoặc 9:16, phụ đề SRT / VTT. Lời đọc là giọng thu của giáo viên hoặc giọng máy tiếng Việt chạy ngay trên máy (5 người đọc).
- **Thuật ngữ** và **Hỏi đáp** cho người mới bắt đầu.

## Bắt đầu

**Dùng trên lớp:** mở <https://vantupham.github.io/lupmachine/> bằng Chrome hoặc Edge bản mới trên máy tính. Firefox và Safari dùng được phần lớn tính năng. Sau lần mở đầu tiên có mạng, ứng dụng chạy được cả khi mất mạng.

**Chạy trên máy của bạn** (cần Node.js 22.22+, 24.15+ hoặc 26+):

```bash
git clone https://github.com/vantupham/lupmachine.git
cd lupmachine
npm ci
npm run dev      # mở http://localhost:5173/lupmachine/
```

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy bản phát triển |
| `npm test` | Chạy kiểm thử |
| `npm run test:e2e` | Kiểm thử đầu cuối (Playwright) |
| `npm run lint` · `npm run typecheck` | Kiểm tra quy chuẩn mã và kiểu |
| `npm run build` | Build bản phát hành vào `dist/` |

## Công nghệ

React · TypeScript · Vite · TensorFlow.js · ONNX Runtime Web · Dexie (IndexedDB) · Zod · i18next.

Ứng dụng là trang tĩnh trên GitHub Pages: mô hình chạy trong Web Worker, dữ liệu lưu trong IndexedDB của trình duyệt, không có máy chủ nhận dữ liệu.

```
src/
├── app/        khung trang và các trang
├── features/   các xưởng, bài học, video bài giảng, giọng máy…
├── core/       lõi thuần TypeScript, không phụ thuộc React (thuật toán, dữ liệu)
├── content/    nội dung bài học, bộ dữ liệu mẫu
├── storage/    lưu trữ IndexedDB, schema tệp dự án
├── i18n/       bản dịch tiếng Việt / tiếng Anh
└── ui/         thành phần giao diện dùng chung
```

## Đóng góp

Mọi đóng góp đều quý, đặc biệt từ **giáo viên**. Bạn không cần biết lập trình:

- **Báo lỗi kiến thức** hoặc chỗ giải thích khó hiểu: dùng mẫu *Báo lỗi nội dung* trong [Issues](https://github.com/vantupham/lupmachine/issues/new/choose).
- **Đề xuất bài học, hoạt động** hoặc chia sẻ kinh nghiệm dùng trên lớp: dùng mẫu *Đề xuất*.

Với **nhà phát triển**: fork repo, tạo nhánh từ `main`, viết kiểm thử trước, rồi mở Pull Request. Quy trình, nguyên tắc mã nguồn và nguyên tắc về độ tin cậy khoa học có trong [CONTRIBUTING.md](CONTRIBUTING.md). Khi tham gia, vui lòng tuân theo [Quy tắc ứng xử](CODE_OF_CONDUCT.md).

Các thay đổi qua từng phiên bản được ghi trong [CHANGELOG.md](CHANGELOG.md).

## Giấy phép và ghi công

- **Mã nguồn:** [MIT](LICENSE).
- **Nội dung bài học và tài liệu:** [CC BY 4.0](CONTENT_LICENSE.md).
- **Bộ ảnh thật** trong `public/datasets/`: giữ giấy phép gốc, ghi công từng ảnh (ảnh hoa: CC BY 2.0; ảnh lá đậu: MIT, © 2020 AIR Lab Makerere University). Xem [public/datasets/README.md](public/datasets/README.md).
- **Bộ dữ liệu bảng:** Iris (CC BY 4.0), chim cánh cụt Palmer (CC0 1.0). Xem [src/content/tabular/README.md](src/content/tabular/README.md).
- **Mô hình:** MobileNetV2 (Apache-2.0); giọng máy tiếng Việt Piper của CakeByVPBank (MIT). Xem [public/tts/README.md](public/tts/README.md).

---

## English

**LUP Machine** is a transparent, in-browser AI lab for Vietnamese lower and upper secondary students (ages 11–18). Students train machine-learning models on their own images, sounds, poses, Vietnamese text or tables, then *open the lid* step by step to see how the data becomes numbers, how the model learns, where it looks and why it makes mistakes.

- Runs entirely in the browser: no server, no account, no tracking; works offline after the first visit.
- Every visualization is labelled *exact* or *approximate*; hand-written algorithms are checked against scikit-learn and NumPy.
- Includes interactive lessons with printable worksheets, an algorithm playground, an AI ethics lab, classroom assignment packs and lecture-video export with an offline Vietnamese voice.
- The interface is available in Vietnamese and English; lesson content is written for Vietnamese classrooms.

**Try it:** <https://vantupham.github.io/lupmachine/> · **Contribute:** see [CONTRIBUTING.md](CONTRIBUTING.md) · **License:** code MIT, content CC BY 4.0.
