/**
 * Tệp mô hình giọng máy, nằm ở public/tts: service worker không tải sẵn, chỉ lưu khi có người dùng tới,
 * và giữ qua các lần cập nhật ứng dụng. Tên tệp có mã băm nội dung: đổi mô hình thì đổi tên,
 * nên trình duyệt không bao giờ dùng nhầm bản cũ đã lưu. (Cấu hình giọng nằm trong mã, xem speech-worker.)
 */
export const VOICE_MODEL_URL = `${import.meta.env.BASE_URL}tts/vi_VN-csa-voice-piper-v3-medium.int8-b863e103.onnx`;
/** Cỡ tệp mô hình, cho thanh tiến độ khi máy chủ nén gzip (không gửi kích thước thật). */
export const VOICE_MODEL_BYTES = 26_136_561;
