# Giọng máy tiếng Việt (tự lưu trữ)

Giọng đọc lời giảng khi người dùng chọn "Giọng máy" trong bảng Video bài giảng. Không tải sẵn khi mở trang:
chỉ tải lần đầu dùng giọng máy (~19 MB nén), sau đó lưu lại để chạy ngoại tuyến.
Tạo lại bằng: `python scripts/build-tts-model.py`

## vi_VN-csa-voice-piper-v3-medium.int8-b863e103.onnx

Tên tệp mang 8 ký tự đầu mã băm SHA-256: đổi mô hình thì đổi tên, trình duyệt đã lưu bản cũ sẽ tải bản mới.
Cấu hình giọng (`.onnx.json`, bảng âm vị → id, người đọc) nằm trong mã: `src/core/tts/vi_VN-csa-voice-piper-v3-medium.onnx.json`.

| | |
|---|---|
| Kiến trúc | Piper (VITS, ~77 triệu tham số, Pre-LayerNorm + hàm Snake), 22 050 Hz, chất lượng *medium* |
| Người đọc | 5 người đọc giọng Bắc (đầu vào `sid`): 0 Ngọc Lan (mặc định), 1 Minh Anh, 2 Quang Huy (nam), 3 Thu Hà, 4 Yến Nhi |
| Đầu vào | Dãy id âm vị (ký hiệu espeak-ng cho tiếng Việt, cùng bảng id với các giọng Piper tiếng Việt khác), do `src/core/tts` tự chuyển từ chữ Việt |
| Bản gốc | [CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39](https://huggingface.co/CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39) `vi_VN-csa-voice-piper-v3-medium.onnx`, bản `8ea5013` — giấy phép **MIT** (theo thẻ mô hình) |
| Dữ liệu huấn luyện | 257 giờ giọng **tổng hợp** do hai mô hình nhân bản giọng đọc ra rồi kiểm lại bằng nhận dạng tiếng nói: [OmniVoice](https://github.com/k2-fsa/OmniVoice) (k2-fsa, **Apache-2.0**) và [VoxCPM2](https://github.com/OpenBMB/VoxCPM) (OpenBMB, **Apache-2.0**). Thẻ mô hình không nói giọng mẫu để nhân bản là của ai; giọng máy không mang tên hay giọng của người thật nào được công bố. |
| Thay đổi so với bản gốc | Lượng tử hóa trọng số int8 (`onnxruntime.quantization.quantize_dynamic`, QUInt8, onnxruntime 1.24.2), **trừ bộ tạo sóng** (các nút `/dec/`, giữ fp32 vì lượng tử nó làm giọng rè rõ): 77,1 MB → 26,1 MB |

**SHA-256**

```
vi_VN-csa-voice-piper-v3-medium.onnx (bản gốc)     99424831c88afec929eba3aef83a1b3d92f261b0bdc771bc2458f7f1ba63b6d2
vi_VN-csa-voice-piper-v3-medium.int8-b863e103.onnx b863e10333fb97ff7d23912e5a0c4a852f2fc750c0b584308e1ded44d871faa8
```

**Giấy phép MIT của mô hình gốc** (thẻ mô hình ghi `license: mit`, không kèm tệp LICENSE nên ghi chủ sở hữu theo tên kho):

```
Copyright (c) CakeByVPBank

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Thư viện chạy mô hình

[onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1 (Microsoft, giấy phép **MIT**): tệp
`ort-wasm-simd-threaded.wasm` được Vite chép từ `node_modules` vào `assets/` khi build, cũng chỉ tải khi cần.

Âm thanh do giọng máy tạo ra trong video được ghi công ở cảnh "Ghi công" của video và trang Giới thiệu.
