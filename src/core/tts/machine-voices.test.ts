import voiceConfig from './vi_VN-csa-voice-piper-v3-medium.onnx.json';
import { DEFAULT_MACHINE_VOICE, MACHINE_VOICES, isMachineVoiceId, speakerIdOf } from './machine-voices';

test('5 người đọc, mỗi người một số thứ tự riêng trong mô hình, đủ hết người đọc của mô hình', () => {
  const ids = MACHINE_VOICES.map((v) => speakerIdOf(v.id));
  expect(new Set(ids).size).toBe(MACHINE_VOICES.length);
  expect([...ids].sort()).toEqual(Object.values(voiceConfig.speaker_id_map).sort());
});

test('mặc định là Ngọc Lan (người đọc 0, cũng là mặc định của mô hình)', () => {
  expect(DEFAULT_MACHINE_VOICE).toBe('ngoc-lan');
  expect(speakerIdOf(DEFAULT_MACHINE_VOICE)).toBe(0);
});

test('chỉ nhận đúng mã giọng đã biết (dữ liệu từ tin nhắn worker không đáng tin)', () => {
  expect(isMachineVoiceId('quang-huy')).toBe(true);
  for (const bad of ['', 'constructor', 'toString', 'Ngọc Lan', 3, null, undefined, {}]) expect(isMachineVoiceId(bad)).toBe(false);
});
