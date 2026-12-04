#!/usr/bin/env python3
"""Synthesize a sound-design layer (WAV) from a cue sheet. No internet, no licences.

Usage: python3 -I make_sfx.py CUES.json OUT.wav [--match SOUNDTRACK.wav]

CUES.json:
{
  "duration": 15.0187,              # seconds (or use --match to copy the soundtrack length exactly)
  "cues": [
    {"t": 0.00, "type": "whoosh",  "gain": -20, "d": 0.45, "f0": 400, "f1": 5000, "peak": 0.7},
    {"t": 2.77, "type": "impact",  "gain": -12},
    {"t": 5.58, "type": "pop",     "gain": -17, "f": 780, "pan": -0.5},
    {"t": 8.00, "type": "counter", "gain": -26, "from": 5, "to": 15, "dur": 0.5},
    {"t": 9.72, "type": "ding",    "gain": -18, "f": 1318.5}
  ]
}
Types: whoosh(d,f0,f1,peak) riser(d) impact(d) shimmer(d,base) pop(f,d) tick(d)
       ding(d,f) sweep(d,f0,f1) counter(from,to,dur: one tick per number, ease-out cubic)
"t" = the exact second of the visual event. Whooshes peak at t + peak*d, so start them
slightly BEFORE a cut (t = cut - peak*d) to land the peak on the cut.
"""
import argparse, json, sys, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(7)


def onepole_lp(x, fc):
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a[i]) * x[i] + a[i] * s; y[i] = s
    return y


def bandsweep(x, f0, f1):
    f = np.geomspace(f0, f1, len(x))
    lo = onepole_lp(x, f * 1.6)
    return lo - onepole_lp(lo, f * 0.6)


def norm(y):
    return y / (np.abs(y).max() + 1e-9)


def whoosh(d=0.5, f0=300, f1=4000, peak=0.6, **_):
    n = int(d * SR); y = bandsweep(rng.standard_normal(n), f0, f1); t = np.arange(n) / n
    e = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.6)
    y = norm(y * e); pan = np.linspace(-0.7, 0.7, n); a = (pan + 1) / 2 * np.pi / 2
    return (y * np.cos(a), y * np.sin(a))


def riser(d=0.8, **_):
    n = int(d * SR); t = np.arange(n) / SR; f = np.geomspace(180, 1400, n)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (0.35 * np.sin(ph) + 0.2 * np.sin(2 * ph) + 2 * bandsweep(rng.standard_normal(n), 500, 9000)) * (t / d) ** 2.5
    return norm(y)


def impact(d=1.6, **_):
    n = int(d * SR); t = np.arange(n) / SR; f = 55 * np.exp(-t * 3) + 38
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.6)
    click = onepole_lp(rng.standard_normal(n), 3000) * np.exp(-t * 60)
    tail = onepole_lp(rng.standard_normal(n), 900) * np.exp(-t * 4) * 0.35
    return norm(sub + 1.5 * click + tail)


def shimmer(d=1.8, base=880, **_):
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, (m, a) in enumerate([(1, 1), (1.5, .7), (2, .6), (3, .4), (4, .3), (5.04, .2)]):
        y += a * np.sin(2 * np.pi * base * m * t + rng.uniform(0, 6)) * (0.6 + 0.4 * np.sin(2 * np.pi * (5 + k) * t))
    return norm(y * np.clip(t / 0.03, 0, 1) * np.exp(-t * 2.2))


def pop(f=900, d=0.12, **_):
    n = int(d * SR); t = np.arange(n) / SR; fr = f * (1 + 1.2 * np.exp(-t * 60))
    return norm(np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 38) * np.clip(t / 0.002, 0, 1))


def tick(d=0.04, **_):
    n = int(d * SR); t = np.arange(n) / SR
    return norm(onepole_lp(rng.standard_normal(n), 6000) * np.exp(-t * 180) + 0.6 * np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 150))


def ding(d=1.4, f=1318.5, **_):
    n = int(d * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 3) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t * 5)
    return norm(y * np.clip(t / 0.004, 0, 1) * np.exp(-t * 3.2))


def sweep(d=0.45, f0=400, f1=1200, **_):
    n = int(d * SR); t = np.arange(n) / SR; f = np.geomspace(f0, f1, n)
    e = np.clip(t / 0.15, 0, 1) ** 1.5 * np.clip((d - t) / 0.2, 0, 1) ** 1.5
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * e)


GEN = dict(whoosh=whoosh, riser=riser, impact=impact, shimmer=shimmer, pop=pop, tick=tick, ding=ding, sweep=sweep)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cues"); ap.add_argument("out"); ap.add_argument("--match")
    a = ap.parse_args()
    spec = json.load(open(a.cues))
    if a.match:
        with wave.open(a.match) as w:
            nframes = w.getnframes() * SR // w.getframerate()
    else:
        nframes = int(spec["duration"] * SR)
    L = np.zeros(nframes); R = np.zeros(nframes)

    def place(sig, t, gain_db=0.0, pan=0.0):
        g = 10 ** (gain_db / 20); i = int(round(t * SR))
        if isinstance(sig, tuple):
            l, r = sig
        else:
            ang = (pan + 1) / 2 * np.pi / 2; l, r = sig * np.cos(ang), sig * np.sin(ang)
        n = min(len(l), nframes - i)
        if n > 0 and i >= 0:
            L[i:i + n] += g * l[:n]; R[i:i + n] += g * r[:n]

    for c in spec["cues"]:
        typ, t, gain, pan = c["type"], float(c["t"]), float(c.get("gain", -20)), float(c.get("pan", 0))
        if typ == "counter":
            prev, steps = None, max(1, int(c.get("dur", 0.5) * 30))
            for k in range(steps + 1):
                p = k / steps; v = round(c["from"] + (c["to"] - c["from"]) * (1 - (1 - p) ** 3))
                if prev is not None and v != prev:
                    place(tick(), t + k / 30, gain, pan)
                prev = v
            continue
        params = {k: v for k, v in c.items() if k not in ("t", "type", "gain", "pan")}
        place(GEN[typ](**params), t, gain, pan)
    out = np.stack([L, R], 1)
    print(f"{len(spec['cues'])} cues, sfx peak {20 * np.log10(np.abs(out).max() + 1e-9):.1f} dBFS, {nframes / SR:.3f}s")
    with wave.open(a.out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(out, -1, 1) * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    sys.exit(main())
