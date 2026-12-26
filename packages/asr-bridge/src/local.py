"""Optional Python engines. Keep progress logs out of the JSON result."""
import json
import sys

engine, audio, output, model = sys.argv[1:]
if engine == "faster-whisper":
    from faster_whisper import WhisperModel

    segments, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(
        audio, word_timestamps=True
    )
    result = {"segments": [
        {"text": s.text, "start": s.start, "end": s.end,
         "words": [{"word": w.word, "start": w.start, "end": w.end} for w in s.words or []]}
        for s in segments
    ]}
elif engine == "funasr":
    from funasr import AutoModel

    recognizer = AutoModel(model=model, vad_model="fsmn-vad", punc_model="ct-punc",
                           device="cpu", disable_update=True)
    result = recognizer.generate(input=audio, sentence_timestamp=True)
else:
    raise ValueError("Unknown engine")

with open(output, "w", encoding="utf-8") as stream:
    json.dump(result, stream, ensure_ascii=False, default=lambda value: value.tolist())
