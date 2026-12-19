"""Generate World English Bible narration audio locally using Kokoro-ONNX.

Setup (kept on C: to save space on D:):
  C:\\kokoro-bible\\.venv\\Scripts\\python.exe scripts\\generate_kokoro.py --samples
  C:\\kokoro-bible\\.venv\\Scripts\\python.exe scripts\\generate_kokoro.py --days 1 --voice bm_george
  C:\\kokoro-bible\\.venv\\Scripts\\python.exe scripts\\generate_kokoro.py --days 1-7 --voice af_heart
  C:\\kokoro-bible\\.venv\\Scripts\\python.exe scripts\\generate_kokoro.py --chapters GEN1,PSA23 --voice am_michael
  C:\\kokoro-bible\\.venv\\Scripts\\python.exe scripts\\generate_kokoro.py --list-voices
"""

from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
DEFAULT_MODEL = Path(r"C:\kokoro-bible\models\kokoro-v1.0.onnx")
DEFAULT_VOICES = Path(r"C:\kokoro-bible\models\voices-v1.0.bin")
DEFAULT_OUT = Path(r"C:\kokoro-bible\output")

SAMPLE_VOICES = [
    ("af_heart", "US female - warm"),
    ("am_michael", "US male - warm & steady"),
    ("am_adam", "US male - deep"),
    ("bf_emma", "UK female - clear & calm"),
    ("bm_george", "UK male - classic narrator"),
    ("bm_lewis", "UK male - rich"),
]


def lang_for_voice(voice: str) -> str:
    return "en-gb" if voice.startswith("b") else "en-us"


def normalize_text(line: str) -> str:
    return re.sub(r"\s+", " ", line).strip()


def split_chunk(text: str, max_chars: int = 380) -> list[str]:
    """Split long verses on sentence/clause boundaries so Kokoro stays well within its token limit."""
    if len(text) <= max_chars:
        return [text]
    parts = re.split(r"(?<=[.!?;:])\s+", text)
    chunks: list[str] = []
    cur = ""
    for p in parts:
        if not cur:
            cur = p
        elif len(cur) + 1 + len(p) <= max_chars:
            cur = f"{cur} {p}"
        else:
            chunks.append(cur)
            cur = p
    if cur:
        chunks.append(cur)
    return chunks


def synth_lines(kokoro: Kokoro, lines: list[str], voice: str, speed: float) -> tuple[np.ndarray, int]:
    lang = lang_for_voice(voice)
    pieces: list[np.ndarray] = []
    sr = 24000

    for idx, raw in enumerate(lines):
        line = normalize_text(raw)
        if not line:
            continue
        for chunk in split_chunk(line):
            audio, sr = kokoro.create(chunk, voice=voice, speed=speed, lang=lang)
            pieces.append(np.asarray(audio, dtype=np.float32))
            pieces.append(np.zeros(int(sr * 0.12), dtype=np.float32))
        pause_s = 0.55 if idx < 2 else 0.30
        pieces.append(np.zeros(int(sr * pause_s), dtype=np.float32))

    if not pieces:
        return np.zeros(0, dtype=np.float32), sr
    return np.concatenate(pieces), sr


def parse_days_arg(spec: str, max_days: int) -> list[int]:
    out: set[int] = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            for d in range(int(a), int(b) + 1):
                if 1 <= d <= max_days:
                    out.add(d)
        else:
            d = int(part)
            if 1 <= d <= max_days:
                out.add(d)
    return sorted(out)


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate Bible narration audio using Kokoro-ONNX.")
    ap.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    ap.add_argument("--voices", type=Path, default=DEFAULT_VOICES)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--voice", default="bm_george", help="Kokoro voice id for chapters.")
    ap.add_argument("--speed", type=float, default=0.95, help="Speech speed multiplier (default 0.95).")
    ap.add_argument("--samples", action="store_true", help="Generate short Genesis 1:1-3 samples in several voices.")
    ap.add_argument("--days", help="Plan day numbers/ranges, e.g. '1' or '1-7' or '1,3,5'.")
    ap.add_argument("--chapters", help="Comma-separated chapter ids, e.g. 'GEN1,GEN2,GEN3'.")
    ap.add_argument("--all", action="store_true", help="Generate all chapters in plan.json.")
    ap.add_argument("--force", action="store_true", help="Overwrite existing audio files.")
    ap.add_argument("--list-voices", action="store_true", help="List available voices in voices-v1.0.bin.")
    args = ap.parse_args()

    if not args.model.exists() or not args.voices.exists():
        raise SystemExit(f"Missing model or voices file:\n  {args.model}\n  {args.voices}")

    print(f"Loading Kokoro from {args.model} ...")
    kokoro = Kokoro(str(args.model), str(args.voices))
    available = set(kokoro.get_voices())

    if args.list_voices:
        for v in sorted(available):
            print(v)
        return

    bible: dict[str, str] = json.loads((DATA_DIR / "bible.json").read_text(encoding="utf-8"))
    plan = json.loads((DATA_DIR / "plan.json").read_text(encoding="utf-8"))

    if args.samples:
        sample_lines = [l for l in bible["GEN1"].split("\n") if l.strip()][:5]
        sample_dir = args.out / "samples"
        sample_dir.mkdir(parents=True, exist_ok=True)
        for voice, desc in SAMPLE_VOICES:
            if voice not in available:
                print(f"Skipping {voice} (not in voices file)")
                continue
            dest = sample_dir / f"sample_{voice}.wav"
            if dest.exists() and not args.force:
                print(f"Skip existing {dest}")
                continue
            t0 = time.perf_counter()
            audio, sr = synth_lines(kokoro, sample_lines, voice, args.speed)
            sf.write(str(dest), audio, sr)
            dur = len(audio) / sr
            print(f"Saved {dest.name} ({desc}) | audio {dur:.1f}s | took {time.perf_counter() - t0:.1f}s")

    chapter_ids: list[str] = []
    if args.days:
        for d in parse_days_arg(args.days, len(plan["days"])):
            for _book, _num, cid in plan["days"][d - 1][1]:
                if cid not in chapter_ids:
                    chapter_ids.append(cid)
    if args.chapters:
        for cid in (x.strip().upper() for x in args.chapters.split(",") if x.strip()):
            if cid not in chapter_ids:
                chapter_ids.append(cid)
    if args.all:
        for _date, chs in plan["days"]:
            for _book, _num, cid in chs:
                if cid not in chapter_ids:
                    chapter_ids.append(cid)

    if chapter_ids:
        if args.voice not in available:
            raise SystemExit(f"Voice '{args.voice}' not found. Run --list-voices to inspect available voices.")
        out_dir = args.out / "chapters" / args.voice
        out_dir.mkdir(parents=True, exist_ok=True)
        for i, cid in enumerate(chapter_ids, 1):
            text = bible.get(cid)
            if not text:
                print(f"[{i}/{len(chapter_ids)}] Missing text for {cid}")
                continue
            dest = out_dir / f"{cid}.wav"
            if dest.exists() and not args.force:
                print(f"[{i}/{len(chapter_ids)}] Skip existing {dest}")
                continue
            t0 = time.perf_counter()
            lines = [l for l in text.split("\n") if l.strip()]
            audio, sr = synth_lines(kokoro, lines, args.voice, args.speed)
            sf.write(str(dest), audio, sr)
            dur = len(audio) / sr
            print(f"[{i}/{len(chapter_ids)}] Saved {dest.name} | audio {dur / 60:.1f} min | took {time.perf_counter() - t0:.1f}s")

    if not args.samples and not chapter_ids:
        ap.print_help()


if __name__ == "__main__":
    main()
