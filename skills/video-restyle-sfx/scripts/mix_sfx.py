#!/usr/bin/env python3
"""Mix an SFX layer under a soundtrack with a ZERO-LATENCY offline limiter.

Usage: python3 -I mix_sfx.py SOUNDTRACK.wav SFX.wav OUT.wav [--sfx-gain 9] [--ceiling -1]

Why not ffmpeg amix+alimiter? alimiter's look-ahead delays the audio (~2 ms with attack=2),
which shifts the soundtrack against the picture. Here the gain curve is computed on the whole
file first (look-ahead is free offline), so the output stays sample-aligned with the input.
Both WAVs must share the sample rate (resample with ffmpeg -ar 48000 first if needed).
"""
import argparse, wave
import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d


def rd(p):
    with wave.open(p) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()).astype(float) / 32768
        if x.shape[1] == 1:
            x = np.repeat(x, 2, 1)
        return x, w.getframerate()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("soundtrack"); ap.add_argument("sfx"); ap.add_argument("out")
    ap.add_argument("--sfx-gain", type=float, default=9.0)
    ap.add_argument("--ceiling", type=float, default=-1.0)
    a = ap.parse_args()
    o, sr = rd(a.soundtrack); s, sr2 = rd(a.sfx)
    assert sr == sr2, f"sample rates differ ({sr} vs {sr2})"
    n = min(len(o), len(s))
    m = o.copy(); m[:n] += 10 ** (a.sfx_gain / 20) * s[:n]
    ceil = 10 ** (a.ceiling / 20)
    raw = np.minimum(1, ceil / np.maximum(np.abs(m).max(1), 1e-9))
    w = int(0.004 * sr)
    gain = uniform_filter1d(minimum_filter1d(raw, 2 * w + 1), w)
    gain = np.minimum(gain, minimum_filter1d(raw, 3))
    y = m * gain[:, None]
    print(f"max gain reduction {20 * np.log10(gain.min()):.2f} dB, peak {20 * np.log10(np.abs(y).max()):.2f} dBFS, length unchanged ({len(y)} samples)")
    with wave.open(a.out, "wb") as wo:
        wo.setnchannels(2); wo.setsampwidth(2); wo.setframerate(sr)
        wo.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    main()
