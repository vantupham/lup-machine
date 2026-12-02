# Giọng máy tiếng Việt (tự lưu trữ)

Giọng đọc lời giảng khi người dùng chọn "Giọng máy" trong bảng Video bài giảng. Không tải sẵn khi mở trang:
chỉ tải lần đầu dùng giọng máy (~13 MB nén), sau đó lưu lại để chạy ngoại tuyến.
Tạo lại bằng: `python scripts/build-tts-model.py`

## vi_VN-vais1000-medium.int8-d3ad1611.onnx

Tên tệp mang 8 ký tự đầu mã băm SHA-256: đổi mô hình thì đổi tên, trình duyệt đã lưu bản cũ sẽ tải bản mới.
Cấu hình giọng (`.onnx.json`, bảng âm vị → id) nằm trong mã: `src/core/tts/vi_VN-vais1000-medium.onnx.json`.

| | |
|---|---|
| Kiến trúc | Piper (VITS), 1 giọng, 22 050 Hz, chất lượng *medium* |
| Đầu vào | Dãy id âm vị (ký hiệu espeak-ng cho tiếng Việt), do `src/core/tts` tự chuyển từ chữ Việt |
| Bản gốc | [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) `vi/vi_VN/vais1000/medium`, bản `670c4b3` — giấy phép **MIT** |
| Dữ liệu huấn luyện | [VAIS-1000: Vietnamese Speech Synthesis Corpus](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus) — giấy phép **CC BY 4.0** |
| Giọng gốc để tinh chỉnh | Piper `hifi_tts_92` (bộ dữ liệu Hi-Fi TTS, người đọc 92) — giấy phép **CC BY 4.0** |
| Thay đổi so với bản gốc | Lượng tử hóa trọng số int8 (`onnxruntime.quantization.quantize_dynamic`, QUInt8, onnxruntime 1.24.2): 63,2 MB → 18,7 MB |

**SHA-256**

```
vi_VN-vais1000-medium.onnx (bản gốc)     0567643f67b8329a46b3f0b549befc58e1e7e21ef558677768068d23a41d8471
vi_VN-vais1000-medium.int8-d3ad1611.onnx d3ad1611d04cd72e3ee8c6c891910281318facd08be5676c5435ea0f5ea1987d
```

## Thư viện chạy mô hình

[onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1 (Microsoft, giấy phép **MIT**): tệp
`ort-wasm-simd-threaded.wasm` được Vite chép từ `node_modules` vào `assets/` khi build, cũng chỉ tải khi cần.

Âm thanh do giọng máy tạo ra trong video được ghi công ở cảnh "Ghi công" của video và trang Giới thiệu.
