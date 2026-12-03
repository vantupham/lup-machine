# S6 — Bản nháp trang Thuật ngữ và trang Hỏi đáp

> Ngày: 2026-12-03 · Trạng thái: **Đã duyệt 2026-12-03, đã đưa lên trang (PR S6)**; nội dung chính thức ở `glossaryPage.*`, `faq.*` trong vi.json / en.json · Thuộc phương án SEO mục 4.
> Quy ước chữ: gọi người đọc là "em" (học sinh) hoặc "thầy cô" khi câu hỏi của giáo viên; không dấu chấm than, không mở đầu "Hãy", không ghi khối lớp, không nhắc tên sản phẩm khác.

---

## A. Trang Thuật ngữ `/thuat-ngu`

### Thay đổi so với phương án gốc
Phương án gốc: mỗi thuật ngữ một trang `/thuat-ngu/:term`. Mỗi thuật ngữ hiện chỉ có **1 câu định nghĩa + 1 ví dụ**, tách ra 25 trang thì mỗi trang quá mỏng (Google có thể coi là nội dung kém giá trị). Đề xuất: **một trang `/thuat-ngu`** đủ cả 25 thuật ngữ, mỗi thuật ngữ có neo riêng để liên kết thẳng tới (ví dụ `/thuat-ngu/#epoch`).

### Nội dung
- **Tiêu đề trang:** Thuật ngữ học máy
- **Câu mở đầu:** Các từ hay gặp khi dạy máy học, giải thích bằng một câu và một ví dụ đời thường. Trong ứng dụng, bấm vào từ có gạch chân chấm để xem nhanh.
- **Định nghĩa và ví dụ:** dùng nguyên văn bảng thuật ngữ đã có trong ứng dụng (`glossary.terms`, đã dùng từ PR #105), **không viết mới**.
- **Mới:** chia 4 nhóm và thêm dòng *Gặp ở đâu* (liên kết):

| Nhóm | Thuật ngữ | Gặp ở đâu |
|------|-----------|-----------|
| **Dữ liệu** | Vector, Đặc trưng (feature), Chuẩn hóa, Seed | Bài *Dạy máy phân biệt hình* (vector, đặc trưng); trang *k-NN* (chuẩn hóa); Mô hình (seed) |
| **Huấn luyện** | Lượt học (epoch), Mất mát (loss), Tốc độ học (learning rate), Cỡ lô (batch size), Quá khớp, Mạng nơ-ron, MobileNetV2, Softmax, Logit | *Gradient descent* (loss, tốc độ học); *Cây quyết định* (quá khớp); *Mạng nơ-ron mini* (mạng nơ-ron, loss); Mô hình (epoch, cỡ lô, MobileNetV2, softmax, logit) |
| **Đánh giá** | Ma trận nhầm lẫn, Gọi đúng (precision), Nhận ra (recall), Ngưỡng tin cậy, R², RMSE | Bài *AI học nhầm điều gì?* (ma trận nhầm lẫn); Mô hình (các mục còn lại) |
| **Thuật toán và hình vẽ** | k-NN, Độ giống cosine, PCA, UMAP, TF-IDF, Ảnh phổ mel | Trang *k-NN*; Mô hình (cosine, PCA, UMAP ở dự án ảnh; TF-IDF ở văn bản; ảnh phổ mel ở âm thanh) |

- **Cho máy tìm kiếm:** tiêu đề "Thuật ngữ học máy: epoch, loss, learning rate, quá khớp… – LUP Machine"; JSON-LD `DefinedTermSet` (mỗi thuật ngữ một `DefinedTerm`).

---

## B. Trang Hỏi đáp `/hoi-dap` (nội dung mới)

**Tiêu đề trang:** Hỏi đáp về LUP Machine
**Câu mở đầu:** Những câu thầy cô, phụ huynh và học sinh hay hỏi trước khi dùng.

**1. LUP Machine là gì?**
Một phòng thí nghiệm AI chạy hoàn toàn trên trình duyệt. Em tự dạy máy nhận ra ảnh, âm thanh, cử chỉ, câu chữ hoặc dữ liệu dạng bảng, rồi xem từng bước máy học: dữ liệu biến thành con số ra sao, máy sửa mình thế nào, đoán sai ở đâu và vì sao.

**2. Có mất phí không?**
Không. LUP Machine miễn phí, mã nguồn mở theo giấy phép MIT. Nội dung bài học theo giấy phép CC BY 4.0: thầy cô được dùng lại và chỉnh sửa, chỉ cần ghi nguồn.

**3. Có cần tạo tài khoản không?**
Không. Mở trang là dùng được, không đăng nhập, không cần email.

**4. Ảnh, giọng nói của học sinh có bị gửi đi đâu không?**
Không. Dữ liệu em đưa vào chỉ lưu trong bộ nhớ trình duyệt của chính máy đó. Trang web không có máy chủ nhận dữ liệu, không dùng cookie theo dõi, không dùng công cụ phân tích. Camera và micro chỉ bật khi em cho phép. Dữ liệu chỉ rời máy khi em tự bấm Xuất để tạo tệp và tự gửi tệp đó.

**5. Máy học ở đâu? Có dùng AI trên mạng không?**
Mọi phép tính chạy ngay trên máy em, trong trình duyệt. Với ảnh, LUP Machine dùng mạng MobileNetV2 đã học sẵn (được tải về cùng trang web) để biến ảnh thành con số, rồi huấn luyện phần còn lại trên dữ liệu của em. Không có ảnh nào được gửi lên mạng để xử lý.

**6. Dùng được khi mất mạng không?**
Được, sau lần mở đầu tiên khi có mạng: trình duyệt lưu sẵn ứng dụng và mô hình. Bộ ảnh mẫu thật và giọng máy đọc lời giảng chỉ được tải khi dùng lần đầu, sau đó cũng dùng được khi mất mạng.

**7. Có cần biết lập trình không?**
Không. Mọi thứ làm bằng cách bấm, kéo, chụp ảnh, ghi âm. Em nào muốn học tiếp có thể mở phần mã Python tương ứng với từng bước; với dự án ảnh và dữ liệu dạng bảng, em còn tải được notebook để chạy lại mô hình trên Google Colab.

**8. Thầy cô giao bài và chấm bài thế nào?**
Ở Góc giáo viên, thầy cô tạo gói bài tập (tệp .lupa) và gửi cho học sinh qua Zalo, Drive hay USB. Học sinh làm bài rồi nộp lại tệp .lups. Thầy cô mở các bài nộp, chấm theo rubric và xuất bảng điểm Excel. Không cần tài khoản, không cần máy chủ.

**9. Học sinh lưu và chia sẻ dự án thế nào?**
Dự án tự lưu trên máy. Để mang sang máy khác, em bấm Xuất .lup rồi mở tệp đó ở máy kia. Với dự án ảnh, em còn làm được video bài giảng ngắn (có phụ đề, lời đọc) để chia sẻ; khuôn mặt trong ảnh được làm mờ, và trước khi tải về có lời nhắc kiểm tra quyền riêng tư.

**10. Dùng máy chung ở phòng tin thì sao?**
Mỗi trình duyệt giữ dự án riêng. Trước khi rời máy dùng chung, em vào trang Giới thiệu và bấm Xóa toàn bộ dữ liệu trên máy này để bạn khác không xem được dự án của em.

**11. Dùng trên điện thoại được không?**
Được, trang tự co theo màn hình. Tuy vậy máy tính hoặc máy tính bảng màn hình lớn sẽ dễ thao tác và xem hình hơn.

**12. Báo lỗi hoặc góp ý ở đâu?**
Trên GitHub của dự án (vantupham/lupmachine), hoặc nhắn cho LUP Machine trên mạng xã hội: @lupmachine.

- **Cho máy tìm kiếm:** tiêu đề "Hỏi đáp: LUP Machine có miễn phí, cần tài khoản, an toàn dữ liệu không? – LUP Machine"; JSON-LD `FAQPage`.

---

## C. Cách hiển thị (khi được duyệt)

- Hai trang mới, có trong sitemap, HTML tạo sẵn, ảnh xem trước riêng.
- Liên kết ở **chân trang** cạnh "Giới thiệu & Quyền riêng tư": *Thuật ngữ*, *Hỏi đáp* (không thêm vào thanh điều hướng chính 5 mục).
- Ô giải thích thuật ngữ trong ứng dụng có thêm liên kết nhỏ "Xem tất cả thuật ngữ".
- Bản tiếng Anh cho cả hai trang.
- Kiểm thử: mọi thuật ngữ thuộc đúng một nhóm; mọi liên kết "Gặp ở đâu" trỏ tới trang có thật; mỗi neo `#…` duy nhất.
