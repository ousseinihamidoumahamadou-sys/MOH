#!/usr/bin/env python3
"""
promo-video · voice-over builder

    python3 voiceover.py <config.json> [--voice piper:upmc:1 | kokoro:ff_siwis] [--speed 1.0] [--out timed.json]

Reads the `vo` lines of every scene, synthesizes each line separately with a
local neural French TTS (Piper or Kokoro, no API key), then:
  * places each line at its scene time (`at` = seconds into the scene, or `gap` =
    seconds after the previous line),
  * stretches scene durations so the voice always fits (never cuts a sentence),
  * syncs the visuals to the voice: hook icons pop when their line is spoken
    (`popAt`), statement lines light up on their word (`highlightAt`),
  * writes <name>.voice.wav, <name>.srt and a timed config (<name>.timed.json)
    that render.cjs picks up automatically (voice is mixed with music ducking).

Line fields: "say" (what the TTS reads, phonetic respellings allowed, e.g.
"mocheune dizaïne" for "motion design"), "text" (what subtitles show, defaults
to say), "at" / "gap", "speed" (per-line override).
"""
import json, os, sys, wave, tarfile, urllib.request, warnings, argparse
import numpy as np
warnings.filterwarnings("ignore")

CACHE = os.path.expanduser(os.environ.get("PROMO_VOICES_DIR", "~/.cache/promo-video/voices"))
PIPER_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-{}.tar.bz2"
PIPER_MODELS = {"upmc": "upmc-medium", "tom": "tom-medium", "siwis": "siwis-medium", "gilles": "gilles-low"}
KOKORO_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/{}"
CHECK = None
TAIL = {"merge": 0.95, "logo": 0.6, "endcard": 1.4, "statements": 0.7}
SR = 44100


def fetch(url, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    print("download", url, file=sys.stderr)
    urllib.request.urlretrieve(url, dest + ".part"); os.replace(dest + ".part", dest)


def make_tts(spec, speed):
    kind, *rest = spec.split(":")
    if kind == "piper":
        from piper import PiperVoice, SynthesisConfig
        name = rest[0] if rest else "upmc"; sid = int(rest[1]) if len(rest) > 1 else None
        full = PIPER_MODELS.get(name, name)
        d = os.path.join(CACHE, f"vits-piper-fr_FR-{full}")
        if not os.path.isdir(d):
            tb = d + ".tar.bz2"; fetch(PIPER_URL.format(full), tb)
            with tarfile.open(tb) as t: t.extractall(CACHE, filter="data")
            os.remove(tb)
        onnx = [f for f in os.listdir(d) if f.endswith(".onnx")][0]
        v = PiperVoice.load(os.path.join(d, onnx))

        def gen(text, sp=1.0):
            cfg = SynthesisConfig(speaker_id=sid, length_scale=1.0 / (speed * sp), noise_scale=0.6, noise_w_scale=0.7, sentence_silence=0.18)
            ch = list(v.synthesize(text, syn_config=cfg))
            return np.concatenate([c.audio_float_array for c in ch]).astype(np.float32), ch[0].sample_rate
        return gen
    if kind == "kokoro":
        from kokoro_onnx import Kokoro
        voice = rest[0] if rest else "ff_siwis"
        d = os.path.join(CACHE, "kokoro")
        for f in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
            if not os.path.exists(os.path.join(d, f)): fetch(KOKORO_URL.format(f), os.path.join(d, f))
        k = Kokoro(os.path.join(d, "kokoro-v1.0.onnx"), os.path.join(d, "voices-v1.0.bin"))

        def gen(text, sp=1.0):
            s, sr = k.create(text, voice=voice, speed=speed * sp, lang="fr-fr")
            return np.asarray(s, dtype=np.float32), sr
        return gen
    raise SystemExit(f"unknown voice engine: {spec}")


def resample(x, sr):
    if sr == SR: return x
    n = int(round(len(x) * SR / sr))
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def trim(x, thr=0.012):
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx): return x
    a = max(0, idx[0] - int(0.015 * SR)); b = min(len(x), idx[-1] + int(0.06 * SR))
    return x[a:b]


def beat_starts(x, beats):
    """Onsets of the `beats` spoken chunks of x, split on its longest internal silences."""
    hop = int(0.01 * SR); env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
    silent = env < max(0.004, 0.06 * env.max())
    gaps, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            if i > 0 and j < len(silent): gaps.append((j - i, j))
            i = j
        else: i += 1
    cut = sorted(g[1] for g in sorted(gaps, reverse=True)[: beats - 1])
    return [0.0] + [c * hop / SR for c in cut]


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("config"); ap.add_argument("--voice"); ap.add_argument("--speed", type=float); ap.add_argument("--out")
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    vcfg = cfg.get("voiceover", {})
    spec = a.voice or vcfg.get("voice", "piper:upmc:1")
    speed = a.speed or vcfg.get("speed", 1.0)
    gen = make_tts(spec, speed)
    base = os.path.splitext(a.out or a.config)[0].replace(".timed", "")
    out_cfg = a.out or base + ".timed.json"

    clips, subs, t0 = [], [], 0.0
    for sc in cfg["scenes"]:
        lines = sc.get("vo", [])
        cursor, starts, ends = 0.0, [], []
        for ln in lines:
            x, sr = gen(ln["say"], ln.get("speed", 1.0))
            x = trim(resample(x, sr))
            st = ln["at"] if "at" in ln else cursor + ln.get("gap", 0.15)
            st = max(st, cursor)  # never overlap the previous line
            dur = len(x) / SR
            if ln.get("beats"):  # one breath, several visual beats (e.g. "Créatif. Rapide. Sur mesure.")
                bs = beat_starts(x, ln["beats"]) + [dur]
                parts = ln.get("text", ln["say"]).split("|") if "|" in ln.get("text", "") else None
                for k in range(ln["beats"]):
                    starts.append(st + bs[k]); ends.append(st + bs[k + 1])
                    if parts: subs.append((t0 + st + bs[k], t0 + st + bs[k + 1], parts[k].strip()))
                if not parts: subs.append((t0 + st, t0 + st + dur, ln.get("text", ln["say"])))
            else:
                starts.append(st); ends.append(st + dur)
                subs.append((t0 + st, t0 + st + dur, ln.get("text", ln["say"])))
            cursor = st + dur
            clips.append((t0 + st, x))
            if CHECK is not None: CHECK.append((ln.get("text", ln["say"]).replace("|", " "), x))
        if lines:
            need = ends[-1] + TAIL.get(sc["type"], 0.45)
            sc["duration"] = round(max(sc.get("duration", 0), need), 2)
            if sc["type"] == "hook" and len(starts) == len(sc.get("items", [])):
                # icon appears on the key word, near the end of its line
                sc["popAt"] = [round(s + 0.55 * (e - s), 3) for s, e in zip(starts, ends)]
            if sc["type"] == "statements" and len(starts) == len(sc.get("lines", [])):
                sc["highlightAt"] = [round(s - 0.05, 3) for s in starts]
        t0 += sc.get("duration", 3.5)

    total = t0
    buf = np.zeros(int(total * SR) + SR, dtype=np.float32)
    for st, x in clips:
        i = int(st * SR); buf[i:i + len(x)] += x[: len(buf) - i]
    buf = buf[: int(total * SR)]
    buf *= 0.9 / max(1e-6, np.abs(buf).max())
    wav = base + ".voice.wav"
    w = wave.open(wav, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((buf * 32767).astype("<i2").tobytes()); w.close()
    with open(base + ".srt", "w") as f:
        for i, (s, e, txt) in enumerate(subs, 1):
            f.write(f"{i}\n{srt_time(s)} --> {srt_time(e)}\n{txt}\n\n")
    cfg["voice"] = os.path.abspath(wav)
    json.dump(cfg, open(out_cfg, "w"), ensure_ascii=False, indent=2)
    print(f"voice {spec} · {len(clips)} lines · total {total:.2f}s")
    print("scene durations:", [(s["type"], s["duration"]) for s in cfg["scenes"]])
    print("wrote", wav, base + ".srt", out_cfg)


if __name__ == "__main__":
    main()
