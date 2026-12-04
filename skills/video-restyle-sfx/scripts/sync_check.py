#!/usr/bin/env python3
"""Measure the audio offset between a reference soundtrack and a rendered video.

Usage: python3 -I sync_check.py ORIGINAL RENDER [--max-ms 50]
Prints the lag in samples/ms (positive = render is late) and the correlation.
Exit code 1 if |lag| > 0 samples at 48 kHz (anything else means a desync was introduced).
"""
import argparse, subprocess, sys
import numpy as np


def load(path, sr=48000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("original"); ap.add_argument("render")
    ap.add_argument("--max-ms", type=float, default=50)
    a = ap.parse_args()
    sr = 48000
    o, r = load(a.original), load(a.render)
    n = min(len(o), len(r))
    m = int(a.max_ms * sr / 1000)
    lo, hi = sr, min(n - m, sr * 12)
    seg_o = o[lo:hi]
    seg_r = r[lo - m:hi + m]
    c = np.correlate(seg_r, seg_o, "valid")
    lag = int(np.argmax(c)) - m
    corr = float(np.corrcoef(o[:n], r[:n])[0, 1])
    print(f"lengths: original {len(o)/sr:.3f}s, render {len(r)/sr:.3f}s")
    print(f"lag: {lag} samples ({lag / sr * 1000:.2f} ms)   correlation at lag 0: {corr:.4f}")
    print("OK: in sync" if lag == 0 else "DESYNC: fix the pipeline (limiter lookahead, padding, atempo...)")
    return 0 if lag == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
