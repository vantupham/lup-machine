"""Tạo giọng máy offline: tải giọng Piper VPBank (5 người đọc, bản gốc) rồi lượng tử hóa int8, giữ nguyên bộ tạo sóng.

Chạy: python scripts/build-tts-model.py   (cần: pip install onnxruntime==1.24.2 onnx)
Ghi ra public/tts/vi_VN-csa-voice-piper-v3-medium.int8-<8 ký tự mã băm>.onnx (26,1 MB, bản gốc 77,1 MB).

Vì sao không lượng tử cả mô hình (22,8 MB): bộ tạo sóng (decoder, khối `/dec/`) của giọng này dùng hàm Snake,
lượng tử nó làm phổ âm lệch gần gấp đôi so với chỉ lượng tử phần còn lại (đo bằng chênh lệch log-phổ khi tắt nhiễu:
0,92 so với 0,44–0,50), nghe rè hơn rõ. Giữ decoder ở fp32 chỉ tốn thêm 3,3 MB.

Nguồn: https://huggingface.co/CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39 (giấy phép MIT). Xem public/tts/README.md.
"""
import hashlib
import shutil
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import onnx
from onnxruntime.quantization import QuantType, quantize_dynamic

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_SHA256 = "b863e10333fb97ff7d23912e5a0c4a852f2fc750c0b584308e1ded44d871faa8"
NAME = "vi_VN-csa-voice-piper-v3-medium"
REVISION = "8ea50134bea762f6a1faac671e1a33c41871289c"
SOURCE = f"https://huggingface.co/CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39/resolve/{REVISION}/{NAME}.onnx"
SOURCE_SHA256 = "99424831c88afec929eba3aef83a1b3d92f261b0bdc771bc2458f7f1ba63b6d2"
SOURCE_BYTES = 77_100_991


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(url: str, dest: Path, size: int, attempts: int = 8) -> None:
    """Tải nối (HTTP Range) khi kết nối đứt giữa chừng: tệp 77 MB hay bị cắt cụt mà không báo lỗi."""
    for attempt in range(attempts):
        have = dest.stat().st_size if dest.exists() else 0
        if have == size:
            return
        if have > size:
            dest.unlink()  # thừa byte (máy chủ bỏ qua Range ở lần trước): tải lại từ đầu
            have = 0
        request = urllib.request.Request(url, headers={"Range": f"bytes={have}-"} if have else {})
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                # Máy chủ bỏ qua Range (200 thay vì 206): ghi đè từ đầu, không nối vào phần đã có.
                mode = "ab" if have and response.status == 206 else "wb"
                with dest.open(mode) as f:
                    shutil.copyfileobj(response, f)
        except OSError as error:
            print(f"Tải bị ngắt ở {have / 1e6:.1f} MB ({error}), thử lại…")
            time.sleep(2 * (attempt + 1))
    sys.exit(f"Không tải đủ {size} byte sau {attempts} lần")


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "source.onnx"
        download(SOURCE, source, SOURCE_BYTES)
        if sha256(source) != SOURCE_SHA256:
            sys.exit(f"Tệp tải về không khớp mã băm {SOURCE_SHA256}")
        decoder = [n.name for n in onnx.load(str(source)).graph.node if n.name.startswith("/dec/")]
        quantized = Path(tmp) / "quantized.onnx"
        quantize_dynamic(str(source), str(quantized), weight_type=QuantType.QUInt8, nodes_to_exclude=decoder)
        actual = sha256(quantized)
        # Tên tệp có 8 ký tự đầu của mã băm: đổi mô hình → đổi tên → service worker không phục vụ bản cũ đã lưu.
        out = ROOT / "public" / "tts" / f"{NAME}.int8-{actual[:8]}.onnx"
        shutil.copyfile(quantized, out)
    print(f"{out.relative_to(ROOT)}: {out.stat().st_size / 1e6:.1f} MB, sha256 {actual}")
    if actual != OUTPUT_SHA256:
        # Khác bản trong repo (ví dụ onnxruntime khác phiên bản): phải sửa OUTPUT_SHA256, VOICE_MODEL_URL/BYTES, README.
        sys.exit(f"KHÁC bản trong repo ({OUTPUT_SHA256}): cập nhật src/features/tts/voice-files.ts và public/tts/README.md")
    print("Khớp bản trong repo.")


if __name__ == "__main__":
    main()
