/**
 * Web Worker của giọng máy: tải mô hình, chạy onnxruntime (WASM, một luồng) ở luồng riêng,
 * luồng giao diện chỉ nhận âm thanh đã tạo xong.
 */
import * as ort from 'onnxruntime-web/wasm';
import type { PortLike } from '@/core/ml/worker-protocol';
import { serveSynthesizer } from '@/core/tts/speech-protocol';
// Cấu hình giọng (6 KB) nằm trong mã: luôn khớp phiên bản với mã chuyển âm, không phải tải riêng.
import voiceConfig from '@/core/tts/vi_VN-csa-voice-piper-v3-medium.onnx.json';
import { fetchWithProgress } from './download';
import { ORT_WASM_URL } from './ort-wasm';
import { createPiperSynthesizer, parseVoiceConfig, type OrtLike } from './piper-voice';
import { VOICE_MODEL_BYTES, VOICE_MODEL_URL } from './voice-files';

serveSynthesizer(self as unknown as PortLike, async (onProgress) => {
  // GitHub Pages không bật cross-origin isolation nên không có SharedArrayBuffer: chạy một luồng.
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM_URL };
  const config = parseVoiceConfig(voiceConfig);
  const model = await fetchWithProgress(VOICE_MODEL_URL, onProgress, { expectedBytes: VOICE_MODEL_BYTES });
  return createPiperSynthesizer(ort as unknown as OrtLike, model, config);
});
