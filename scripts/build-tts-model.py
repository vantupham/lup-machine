"""Tạo giọng máy offline: tải giọng Piper vi_VN-vais1000-medium (bản gốc) rồi lượng tử hóa int8.

Chạy: python scripts/build-tts-model.py   (cần: pip install onnxruntime==1.24.2)
Ghi ra public/tts/vi_VN-vais1000-medium.int8-<8 ký tự mã băm>.onnx (18,7 MB, nhỏ hơn bản gốc 3,4 lần, nghe gần như nhau).

Nguồn: https://huggingface.co/rhasspy/piper-voices (giấy phép MIT), giọng vais1000 huấn luyện trên
VAIS-1000 (CC BY 4.0), tinh chỉnh từ giọng gốc hifi_tts_92 (bộ Hi-Fi TTS, CC BY 4.0). Xem public/tts/README.md.
"""
import hashlib
import shutil
import sys
import tempfile
import urllib.request
from pathlib import Path

from onnxruntime.quantization import QuantType, quantize_dynamic

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_SHA256 = "d3ad1611d04cd72e3ee8c6c891910281318facd08be5676c5435ea0f5ea1987d"
# Tên tệp có 8 ký tự đầu của mã băm: đổi mô hình → đổi tên → service worker không phục vụ bản cũ đã lưu.
OUT = ROOT / "public" / "tts" / f"vi_VN-vais1000-medium.int8-{OUTPUT_SHA256[:8]}.onnx"
REVISION = "670c4b326e8dfbdbbe6c14a9c5f56d4bb93dcd05"
SOURCE = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/"
    f"{REVISION}/vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx"
)
SOURCE_SHA256 = "0567643f67b8329a46b3f0b549befc58e1e7e21ef558677768068d23a41d8471"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "source.onnx"
        with urllib.request.urlopen(SOURCE) as response, source.open("wb") as f:
            shutil.copyfileobj(response, f)
        if sha256(source) != SOURCE_SHA256:
            sys.exit(f"Tệp tải về không khớp mã băm {SOURCE_SHA256}")
        quantize_dynamic(str(source), str(OUT), weight_type=QuantType.QUInt8)
    actual = sha256(OUT)
    note = "khớp bản trong repo" if actual == OUTPUT_SHA256 else f"KHÁC bản trong repo ({OUTPUT_SHA256})"
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size / 1e6:.1f} MB, sha256 {actual} — {note}")


if __name__ == "__main__":
    main()
