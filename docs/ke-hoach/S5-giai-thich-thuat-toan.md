# S5 — Bản nháp phần giải thích dưới 6 trang Thuật toán

> Ngày: 2026-12-03 · Trạng thái: **Đã duyệt 2026-12-03, đã đưa lên trang (PR S5)**; nội dung chính thức nằm ở `playground.algos.<id>.explainer` trong vi.json / en.json · Thuộc phương án SEO mục 4 (nhóm từ khóa "X là gì").
> Hiện dưới phần thử nghiệm của mỗi trang `/thu-nghiem/<thuat-toan>`, mặc định **mở sẵn** (để máy tìm kiếm và học sinh đều đọc được).
> Mỗi bài: *X là gì?* → *Máy làm thế nào?* (các bước) → *Giống như…* (ví dụ đời thường) → *Thử ngay trên trang này* (chỉ dùng nút có thật trên trang) → *Mạnh ở đâu, yếu ở đâu* → *Xem tiếp* (liên kết nội bộ).
> Quy ước chữ: gọi người đọc là "em", không dùng dấu chấm than, không mở đầu bằng "Hãy"; dùng "tập Huấn luyện / tập Kiểm tra" như trong ứng dụng; không đưa con số nào chưa đo.

---

## 1. k láng giềng gần nhất (k-NN)

### k-NN là gì?
k-NN (k-nearest neighbors, k láng giềng gần nhất) là một trong những thuật toán học máy đơn giản nhất. Nó không rút ra quy tắc nào từ dữ liệu: nó **nhớ nguyên** mọi điểm của tập Huấn luyện. Khi gặp một điểm mới, nó tìm **k điểm gần nhất** rồi cho các điểm đó bỏ phiếu. Lớp nhiều phiếu nhất là câu trả lời.

### Máy làm thế nào?
1. Lưu lại toàn bộ điểm dữ liệu cùng nhãn của chúng.
2. Với điểm cần đoán, đo khoảng cách tới từng điểm đã lưu (khoảng cách thẳng trên mặt phẳng, gọi là khoảng cách Euclid).
3. Chọn ra k điểm có khoảng cách nhỏ nhất.
4. Đếm phiếu theo lớp. Nếu hòa, chọn lớp có số thứ tự nhỏ hơn.

### Giống như…
Em chuyển đến một khu phố mới và muốn biết nên cổ vũ đội bóng nào. Em hỏi k nhà gần mình nhất rồi theo số đông. Hỏi 1 nhà thì dễ gặp đúng nhà "lạ". Hỏi cả phố thì ý kiến của nhóm đông người lấn át nhóm ít người.

### Thử ngay trên trang này
- Chọn **Đặt điểm cần đoán**, bấm vào hình: các đường nét đứt nối tới k láng giềng, bảng **Phiếu bầu** cho thấy từng phiếu.
- Kéo **Số láng giềng k** từ nhỏ lên lớn và nhìn ranh giới màu: k nhỏ thì ranh giới lởm chởm, k lớn thì mượt hơn.
- Thêm một điểm "lạc" của lớp khác vào giữa một vùng màu, rồi so k = 1 với k lớn hơn.

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** dễ hiểu, không cần huấn luyện, vẽ được ranh giới cong theo hình dạng dữ liệu.
- **Yếu:** mỗi lần đoán phải đo khoảng cách tới mọi điểm, nên chậm khi dữ liệu lớn. Kết quả phụ thuộc cách đo khoảng cách: nếu hai trục có đơn vị rất khác nhau (mét và gam), trục có số lớn sẽ quyết định hết.

### Xem tiếp
Trong **Mô hình**, khi dạy máy nhận ra âm thanh, tư thế hay dữ liệu dạng bảng, em chọn được k-NN: mỗi mẫu được biến thành một dãy số (vector) và máy tìm các mẫu gần nhất theo đúng cách trên. Bài học *Dạy máy phân biệt hình* cho thấy việc biến ảnh thành vector.

---

## 2. Cây quyết định

### Cây quyết định là gì?
Cây quyết định là một chuỗi câu hỏi **có / không**, mỗi câu hỏi hỏi về một đặc điểm, ví dụ "x có nhỏ hơn 0,4 không?". Đi theo các câu trả lời từ gốc xuống tới một **lá**, em gặp câu trả lời cuối cùng: lớp mà phần lớn điểm ở lá đó thuộc về. Trên mặt phẳng, mỗi câu hỏi là một đường cắt thẳng đứng hoặc nằm ngang, nên cây chia mặt phẳng thành các ô chữ nhật.

### Máy làm thế nào?
1. Ở nút đang xét, thử mọi câu hỏi có thể (mọi trục, mọi ngưỡng cắt).
2. Với mỗi câu hỏi, đo xem hai nhóm sau khi chia "lẫn lộn" tới đâu, bằng **Gini** hoặc **entropy**. Nhóm chỉ có một lớp là "thuần", độ lẫn lộn bằng 0.
3. Chọn câu hỏi làm độ lẫn lộn giảm nhiều nhất.
4. Lặp lại cho từng nhóm con, cho tới khi nhóm đã thuần, quá ít điểm, hoặc chạm **Độ sâu tối đa**.

### Giống như…
Trò chơi "20 câu hỏi": người giỏi luôn hỏi câu chia được nhiều khả năng nhất ngay từ đầu ("Nó có phải con vật không?") thay vì đoán từng thứ một.

### Thử ngay trên trang này
- Bấm **Mọc thêm một nút** nhiều lần: mỗi lần cây mở thêm một câu hỏi, sơ đồ cây và vùng màu đổi theo, mỗi nút ghi số mẫu và độ tạp chất thật.
- Đổi **Cách đo độ "lẫn lộn"** giữa Gini và Entropy rồi so cây mọc ra.
- Xem biểu đồ **Độ chính xác theo độ sâu tối đa**: càng sâu, cây càng thuộc tập Huấn luyện; nếu đường của tập Kiểm tra đi xuống, đó là **quá khớp**.

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** đọc được bằng mắt: mỗi dự đoán giải thích được bằng chuỗi câu hỏi. Không cần đưa các trục về cùng đơn vị.
- **Yếu:** cây quá sâu học thuộc cả điểm nhiễu. Ranh giới luôn là các bậc thang vuông góc, nên với dữ liệu có ranh giới chéo hoặc cong, cây phải dùng rất nhiều câu hỏi.

### Xem tiếp
Trong **Mô hình** với dữ liệu dạng bảng (ví dụ bộ hoa Iris), em xem được cây mọc từng nút trên dữ liệu thật. Trang **k-NN** cho một cách khác hẳn để vẽ ranh giới.

---

## 3. Hồi quy tuyến tính

### Hồi quy tuyến tính là gì?
Hồi quy tuyến tính dự đoán một **con số** (không phải một lớp) bằng một đường thẳng: ŷ = w·x + b. Trong đó w là **độ dốc** (x tăng 1 thì ŷ tăng bao nhiêu), b là **độ lệch** (giá trị của ŷ khi x = 0). "Học" ở đây là tìm w và b để đường thẳng đi sát các điểm dữ liệu nhất.

### Máy làm thế nào?
1. Với mỗi điểm, đo **sai số**: khoảng cách theo chiều dọc giữa điểm thật (y) và đường thẳng (ŷ).
2. Bình phương từng sai số rồi lấy trung bình: đó là **MSE** (sai số bình phương trung bình). Bình phương khiến một sai số lớn bị phạt nặng hơn nhiều sai số nhỏ.
3. Tìm w và b làm MSE nhỏ nhất. Với đường thẳng, có công thức cho ra ngay đáp án (phương pháp **bình phương tối thiểu**). Cách thứ hai là sửa w, b từng bước nhỏ theo hướng làm MSE giảm (**gradient descent**).

### Giống như…
Em ghi lại số giờ ôn bài và điểm kiểm tra của cả lớp, rồi kẻ một đường thẳng "đi giữa" đám điểm để ước đoán điểm của người ôn 3 giờ. Không đường thẳng nào đi qua mọi điểm, nhưng có một đường sai ít nhất.

### Thử ngay trên trang này
- Kéo **Độ dốc w** và **Độ lệch b** để tự đặt đường của em (màu cam), theo dõi **MSE đường của em**.
- Bật **Hiện hình vuông sai số**: mỗi hình vuông là bình phương sai số của một điểm. MSE là trung bình diện tích các hình vuông đó.
- Bật **Hiện đường của máy** để so: không đường thẳng nào có MSE nhỏ hơn trên dữ liệu này.
- Bấm **Cho máy sửa một bước** vài lần để thấy gradient descent dịch đường của em dần về phía đường của máy.
- Bấm vào hình để thêm một điểm ở thật xa: đường của máy bị kéo lệch đi nhiều.

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** nhanh, dễ giải thích: w cho biết x ảnh hưởng tới ŷ mạnh tới đâu.
- **Yếu:** chỉ vẽ được đường thẳng, nên dữ liệu cong thì luôn sai một phần. Vì bình phương sai số, một vài điểm bất thường có thể kéo lệch cả đường.

### Xem tiếp
Trang **Gradient descent** cho thấy cách "đi xuống dốc" để tìm chỗ MSE nhỏ nhất. Trong **Mô hình** với dữ liệu dạng bảng, em dự đoán được một cột số (ví dụ cân nặng chim cánh cụt) từ các cột khác.

---

## 4. Gradient descent

### Gradient descent là gì?
Gradient descent (đi xuống theo độ dốc) là cách máy tìm chỗ **lỗi nhỏ nhất**. Hình dung lỗi như một mặt đất gồ ghề: mỗi vị trí là một cách chọn tham số, độ cao là độ lớn của lỗi. **Gradient** chỉ hướng dốc lên nhanh nhất, nên đi ngược gradient là đi xuống. Hầu hết mạng nơ-ron, kể cả các mô hình AI lớn, đều học bằng biến thể của cách này.

### Máy làm thế nào?
1. Bắt đầu từ một điểm nào đó.
2. Tính gradient ∇f tại điểm đang đứng: độ dốc theo từng hướng.
3. Bước một đoạn ngược hướng gradient: vị trí mới = vị trí cũ − η × ∇f. Số **η (learning rate)** quyết định bước dài hay ngắn.
4. Lặp lại cho tới khi gần như không còn dốc (đã tới đáy) hoặc hết số bước.

### Giống như…
Em xuống núi trong sương mù, không nhìn thấy chân núi. Em chỉ cảm nhận được mặt đất dưới chân dốc về phía nào, và bước một bước về phía đó. Bước quá ngắn thì đi mãi không tới. Bước quá dài thì có thể nhảy vọt qua thung lũng sang sườn bên kia.

### Thử ngay trên trang này
- Bấm vào hình để chọn điểm xuất phát, rồi bấm **Một bước** hoặc **Chạy**. Mỗi chấm là một bước tính thật; biểu đồ bên dưới cho thấy f giảm dần.
- Tăng **Learning rate η** thật lớn với mặt lỗi **Cái chén**: viên bi nhảy qua đáy và lên cao dần, trang sẽ báo khi điều đó xảy ra.
- Chọn **Thung lũng hẹp**: đường đi chạy zíc zắc qua lại hai bên vách vì một hướng dốc hơn hẳn hướng kia.
- Chọn **Hai hố** và thử xuất phát ở hai phía: viên bi có thể dừng ở hố nông (**cực tiểu địa phương**) thay vì hố sâu nhất (dấu X).

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** chỉ cần tính được độ dốc, nên dùng được cho mô hình có hàng triệu tham số, nơi không có công thức cho ra đáp án ngay.
- **Yếu:** phải chọn η khéo: nhỏ quá thì chậm, lớn quá thì không hội tụ. Có thể kẹt ở cực tiểu địa phương, và điểm xuất phát khác có thể cho kết quả khác.

### Xem tiếp
Trang **Hồi quy tuyến tính** dùng đúng bước này để sửa đường thẳng. Trang **Mạng nơ-ron mini** dùng nó để học hàng chục trọng số cùng lúc.

---

## 5. Phân cụm k-means

### k-means là gì?
k-means chia dữ liệu thành **k nhóm** (cụm) khi dữ liệu **không có nhãn**: không ai nói trước điểm nào thuộc nhóm nào. Đây là ví dụ của **học không giám sát**. Mỗi cụm có một **tâm**, và mỗi điểm thuộc về tâm gần nó nhất.

### Máy làm thế nào?
1. **Khởi đầu:** đặt k tâm. Trang này dùng cách k-means++ (chọn các tâm ban đầu nằm xa nhau) để bắt đầu tốt hơn.
2. **Gán:** mỗi điểm thuộc về tâm gần nó nhất.
3. **Dời tâm:** mỗi tâm chạy về trung bình (chính giữa) các điểm của cụm mình.
4. Lặp lại bước 2 và 3 cho tới khi tâm không dời nữa. Mỗi vòng, tổng bình phương khoảng cách từ các điểm tới tâm của chúng không bao giờ tăng, nên thuật toán chắc chắn dừng.

### Giống như…
Nhà trường muốn đặt k điểm phát nước trong sân sao cho học sinh đi bộ ít nhất. Đặt thử k điểm, mỗi bạn tới điểm gần mình nhất, rồi dời mỗi điểm phát nước về giữa nhóm bạn đang tới đó. Làm lại vài lần, các điểm phát nước tự ổn định.

### Thử ngay trên trang này
- Bấm **Một bước** để xem lần lượt pha *Gán* và *Dời tâm*; mũi tên nét đứt cho thấy tâm đi đâu.
- Bấm **Chọn tâm khởi đầu khác**: cùng dữ liệu, khởi đầu khác có thể cho các cụm khác.
- Đổi **Số cụm k**: máy luôn chia đúng k cụm, kể cả khi dữ liệu thật có số nhóm khác.
- Chọn bộ **Hai vòng tròn lồng nhau**: k-means cắt đôi hai vòng thay vì tách vòng trong khỏi vòng ngoài, vì nó chỉ tìm được cụm dạng "đám tròn".

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** đơn giản, nhanh, không cần nhãn. Hay dùng để gom khách hàng, gom màu ảnh, sắp xếp tài liệu.
- **Yếu:** phải chọn k trước. Kết quả phụ thuộc tâm khởi đầu. Chỉ hợp với các cụm tròn, cỡ gần bằng nhau.

### Xem tiếp
So với trang **k-NN**: cả hai đều đo khoảng cách, nhưng k-NN cần dữ liệu có nhãn để đoán lớp, còn k-means tự tìm nhóm khi chưa có nhãn.

---

## 6. Mạng nơ-ron mini

### Mạng nơ-ron là gì?
Mạng nơ-ron gồm nhiều **nơ-ron** xếp thành tầng. Mỗi nơ-ron làm một việc nhỏ: nhân từng đầu vào với một **trọng số**, cộng lại với một **độ lệch**, rồi cho kết quả qua một **hàm kích hoạt** (ví dụ tanh, ReLU) để uốn cong nó. Một nơ-ron chỉ vẽ được ranh giới thẳng. Ghép nhiều nơ-ron trong các **tầng ẩn**, mạng vẽ được ranh giới cong và phức tạp.

### Máy làm thế nào?
1. **Khởi tạo:** đặt các trọng số ngẫu nhiên nhỏ.
2. **Lan truyền tiến:** đưa mỗi điểm qua từng tầng để ra xác suất của từng lớp.
3. **Đo lỗi:** so với nhãn thật bằng **loss** (trên trang này là cross-entropy trung bình).
4. **Lan truyền ngược:** tính xem mỗi trọng số góp vào lỗi bao nhiêu (gradient), rồi sửa mọi trọng số một bước nhỏ theo **gradient descent**. Lặp lại nhiều bước.

### Giống như…
Một nhóm bạn cùng khoanh vùng trên bản đồ. Mỗi bạn chỉ được kẻ một đường thẳng. Một bạn thì chỉ chia được bản đồ làm hai nửa. Nhưng khi nhiều bạn cùng kẻ rồi một người tổng hợp lại, cả nhóm khoanh được những vùng cong, thậm chí vùng tròn.

### Thử ngay trên trang này
- Chọn bộ **Hai vòng tròn lồng nhau**, đặt **1 tầng ẩn, 1 nơ-ron**, bấm **Huấn luyện**: mạng chỉ vẽ được đường thẳng. Tăng số nơ-ron rồi huấn luyện lại.
- Xem khu **Mỗi nơ-ron ẩn "vẽ" gì?**: mỗi ô nhỏ là đầu ra của một nơ-ron trên cả mặt phẳng; ranh giới cuối cùng được ghép từ chúng.
- Theo dõi biểu đồ **Loss**: loss giảm nghĩa là mạng đang khớp dữ liệu hơn.
- Đổi **Hàm kích hoạt** hoặc bấm **Khởi tạo lại trọng số** để thấy cùng cấu trúc vẫn có thể học ra kết quả khác.
- Thử **Hai dải xoắn ốc**: bộ khó nhất, thường cần nhiều nơ-ron và nhiều bước hơn.

### Mạnh ở đâu, yếu ở đâu
- **Mạnh:** học được hầu như mọi hình dạng ranh giới nếu đủ nơ-ron và đủ dữ liệu. Đây là nền tảng của AI nhận dạng ảnh, giọng nói và các mô hình ngôn ngữ.
- **Yếu:** khó giải thích vì sao mạng ra quyết định. Cần chọn nhiều thứ (số tầng, số nơ-ron, learning rate). Mạng quá lớn so với dữ liệu thì dễ học thuộc lòng.

### Xem tiếp
Trong **Mô hình** ảnh, LUP Machine dùng một mạng nơ-ron rất lớn đã được huấn luyện sẵn (MobileNet) để biến ảnh thành vector, rồi huấn luyện thêm một tầng cuối trên dữ liệu của em. Trang **Gradient descent** cho thấy riêng bước "sửa trọng số".

---

## Cách hiển thị (khi được duyệt)

- Khối `<section>` dưới phần thử nghiệm, tiêu đề cấp 2 (`h2`) cho từng mục; tiêu đề đầu là "*Tên* là gì?" (đúng câu người học hay gõ tìm).
- Tên nút trong "Thử ngay" in đậm, khớp đúng chữ trên trang (kiểm thử tự so khớp với chuỗi giao diện).
- "Xem tiếp" có liên kết thật tới trang thuật toán/bài học liên quan (liên kết nội bộ giúp SEO).
- Có bản tiếng Anh tương ứng trong `en.json`.
- Nội dung này cũng được đưa vào `<noscript>` của trang tạo sẵn, để máy tìm kiếm không chạy JavaScript vẫn đọc được.
- Phần "thông tin bài học" ở phương án gốc (lớp phù hợp) **bỏ**, vì đã quyết định không ghi khối lớp (bài dùng cho nhiều khối); bài học đã có thời lượng và mục tiêu.
