#!/usr/bin/env python3
"""
Intelligibility check for the voice-over: synthesizes every `vo` line with one or
more voices, transcribes it back with Whisper (sherpa-onnx, local) and scores how
close the transcript is to the intended text. Use it to pick the voice and to find
words that need a phonetic respelling in "say".

    python3 vo_check.py <config.json> piper:upmc:1 kokoro:ff_siwis piper:tom ...

Whisper model: downloaded once into $PROMO_VOICES_DIR (sherpa-onnx-whisper-small).
"""
import sys, os, re, difflib, tarfile, unicodedata
import numpy as np
import voiceover as vo

WHISPER = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2"
# homophones Whisper writes for the brand / respellings: count them as right
ALIASES = {"moh": ["mo", "mot", "mots", "maux", "mow", "moh"]}


def norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    for k, al in ALIASES.items():
        for a in al: t = re.sub(rf"\b{a}\b", k, t)
    return " ".join(t.split())


def recognizer():
    import sherpa_onnx
    d = os.path.join(vo.CACHE, "sherpa-onnx-whisper-small")
    if not os.path.isdir(d):
        tb = d + ".tar.bz2"; vo.fetch(WHISPER, tb)
        with tarfile.open(tb) as t: t.extractall(vo.CACHE, filter="data")
        os.remove(tb)
    return sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f"{d}/small-encoder.int8.onnx", decoder=f"{d}/small-decoder.int8.onnx",
                                                     tokens=f"{d}/small-tokens.txt", language="fr", task="transcribe", num_threads=4)


def main():
    import json
    cfg = json.load(open(sys.argv[1])); voices = sys.argv[2:] or [cfg.get("voiceover", {}).get("voice", "piper:upmc:1")]
    speed = cfg.get("voiceover", {}).get("speed", 1.0)
    rec = recognizer()
    lines = [ln for sc in cfg["scenes"] for ln in sc.get("vo", [])]
    for spec in voices:
        gen = vo.make_tts(spec, speed)
        scores, bad = [], []
        for ln in lines:
            x, sr = gen(ln["say"], ln.get("speed", 1.0))
            x = vo.resample(x, sr)
            y = np.interp(np.arange(0, len(x), 44100 / 16000), np.arange(len(x)), x).astype(np.float32)
            st = rec.create_stream(); st.accept_waveform(16000, y); rec.decode_stream(st)
            want, got = norm(ln.get("text", ln["say"]).replace("|", " ")), norm(st.result.text)
            r = difflib.SequenceMatcher(None, want, got).ratio(); scores.append(r)
            if r < 0.85: bad.append(f"    {r:.2f}  «{ln.get('text', ln['say'])}» → «{st.result.text.strip()}»")
        print(f"{spec:18s} score {np.mean(scores):.3f}  (min {min(scores):.2f}, {len(bad)} line(s) < 0.85)")
        for b in bad: print(b)


if __name__ == "__main__":
    main()
