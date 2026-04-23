"""
Whisper transcription script for AutoEdit.
Usage: python3 transcribe.py <audio_path> <output_json_path> <model_size>
"""

import sys
import json
import whisper


def main():
    if len(sys.argv) < 3:
        print("Usage: python3 transcribe.py <audio_path> <output_json> [model_size]")
        sys.exit(1)

    audio_path = sys.argv[1]
    output_path = sys.argv[2]
    model_size = sys.argv[3] if len(sys.argv) > 3 else "small"

    print(f"Loading Whisper model: {model_size}")
    model = whisper.load_model(model_size)

    print(f"Transcribing: {audio_path}")
    result = model.transcribe(audio_path, verbose=False)

    segments = []
    for seg in result.get("segments", []):
        segments.append({
            "start": round(seg["start"], 2),
            "end": round(seg["end"], 2),
            "text": seg["text"].strip(),
        })

    output = {
        "text": result.get("text", ""),
        "language": result.get("language", ""),
        "segments": segments,
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"Transcription saved to: {output_path}")
    print(f"Found {len(segments)} segments")


if __name__ == "__main__":
    main()
