// Tệp WASM của onnxruntime (~15 MB, ~4 MB nén), tự lưu trữ cùng trang (không tải từ CDN).
// Tên tệp do Vite gắn mã băm, dùng chung cho worker (chạy) và giao diện (kiểm tra đã lưu chưa).
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

export const ORT_WASM_URL: string = ortWasmUrl;
