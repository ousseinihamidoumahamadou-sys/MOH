#!/usr/bin/env python3
"""Analyze a video: metadata, scene cuts, audio onsets/loudness/tempo, contact sheet.

Usage:
  python3 -I analyze_video.py VIDEO OUT_DIR [--fps 4] [--frames 0.5,4.8,12.6]

Writes OUT_DIR/<name>_report.json, OUT_DIR/<name>_sheet.jpg (timestamped grid)
and full-resolution stills OUT_DIR/<name>_f_<t>.png for every time in --frames.
Needs ffmpeg/ffprobe and numpy only.
"""
import argparse, json, os, subprocess, sys
import numpy as np

FONT_CANDIDATES = [
    "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_entries",
             "format=duration,bit_rate:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
             "-of", "json", path])
    return json.loads(r.stdout)


def scene_cuts(path, thr):
    r = run(["ffmpeg", "-hide_banner", "-i", path, "-vf", f"select='gt(scene,{thr})',showinfo",
             "-an", "-f", "null", "-"])
    out = []
    for line in r.stderr.splitlines():
        if "pts_time:" in line:
            out.append(round(float(line.split("pts_time:")[1].split()[0]), 3))
    return out


def audio_analysis(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    if len(x) == 0:
        return None
    sr, hop, win = 16000, 400, 1024
    n = len(x) // hop
    spec = []
    for i in range(n):
        s = x[i * hop:i * hop + win]
        if len(s) < win:
            s = np.pad(s, (0, win - len(s)))
        spec.append(np.abs(np.fft.rfft(s * np.hanning(win))))
    spec = np.array(spec)
    flux = np.r_[0, np.maximum(0, np.diff(np.log1p(spec), axis=0)).sum(1)]
    thr = np.convolve(flux, np.ones(16) / 16, "same") * 1.6 + flux.mean() * 0.3
    peaks = [i for i in range(1, n - 1) if flux[i] > thr[i] and flux[i] >= flux[i - 1] and flux[i] >= flux[i + 1]]
    strong = []
    for p in sorted(peaks, key=lambda i: -flux[i]):
        if all(abs(p - q) > 6 for q in strong):
            strong.append(p)
    p90 = np.percentile(flux, 90)
    onsets = [round(p * hop / sr, 2) for p in sorted(strong) if flux[p] > p90]
    rms = np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(1))
    db = 20 * np.log10(rms + 1e-9)
    env = [(round(t * hop / sr, 2), round(float(db[t:t + 8].mean()), 1)) for t in range(0, n, 8)]
    ac = np.correlate(flux - flux.mean(), flux - flux.mean(), "full")[n - 1:]
    lags = np.arange(len(ac)) * hop / sr
    m = (lags > 0.3) & (lags < 1.2)
    beat = float(lags[m][np.argmax(ac[m])]) if m.any() else None
    loud = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
    lufs = [l.strip() for l in loud.splitlines()[-14:] if l.strip().startswith(("I:", "LRA:", "Peak:"))]
    return {"duration": len(x) / sr, "onsets_s": onsets, "rms_envelope_200ms": env,
            "beat_period_s": beat, "bpm": round(60 / beat, 1) if beat else None,
            "peak_dbfs": round(float(20 * np.log10(np.abs(x).max() + 1e-9)), 2), "loudness": lufs}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("out")
    ap.add_argument("--fps", type=float, default=4)
    ap.add_argument("--scene", type=float, default=0.25)
    ap.add_argument("--frames", default="")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    name = os.path.splitext(os.path.basename(a.video))[0][:40]
    font = next((f for f in FONT_CANDIDATES if os.path.exists(f)), None)
    info = probe(a.video)
    dur = float(info["format"]["duration"])
    report = {"file": a.video, "probe": info, "scene_cuts_s": scene_cuts(a.video, a.scene),
              "audio": audio_analysis(a.video)}
    # timestamped contact sheet(s), 8 columns, max 64 tiles per sheet
    per = 64
    total = int(dur * a.fps) + 1
    sheets = []
    for k in range(0, total, per):
        start = k / a.fps
        dt = f"drawtext=fontfile={font}:text='%{{pts\\:flt}}':x=5:y=5:fontsize=20:fontcolor=yellow:box=1:boxcolor=black," if font else ""
        out = os.path.join(a.out, f"{name}_sheet{k // per}.jpg")
        run(["ffmpeg", "-v", "error", "-ss", str(start), "-i", a.video, "-vf",
             f"setpts=PTS+{start}/TB,fps={a.fps},scale=320:-2,{dt}tile=8x8", "-frames:v", "1", "-y", out])
        sheets.append(out)
    report["contact_sheets"] = sheets
    stills = []
    for t in [s for s in a.frames.split(",") if s.strip()]:
        out = os.path.join(a.out, f"{name}_f_{t}.png")
        run(["ffmpeg", "-v", "error", "-ss", t, "-i", a.video, "-frames:v", "1", "-y", out])
        stills.append(out)
    report["stills"] = stills
    path = os.path.join(a.out, f"{name}_report.json")
    with open(path, "w") as f:
        json.dump(report, f, indent=1)
    au = report["audio"] or {}
    print(json.dumps({"report": path, "duration": dur, "scene_cuts_s": report["scene_cuts_s"],
                      "onsets_s": au.get("onsets_s"), "bpm": au.get("bpm"), "loudness": au.get("loudness"),
                      "sheets": sheets, "stills": stills}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
