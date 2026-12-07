#!/usr/bin/env python3
"""Pose les effets sonores sur la vidéo, chacun à son instant, sans toucher à l'audio d'origine.

  mix.py <video> <plan.json> <sortie.mp4>

plan.json : [{"t": 4.0, "file": "whoosh.mp3", "gain_db": -6}, ...]
t = seconde de la vidéo où le son doit commencer. La vidéo n'est pas ré-encodée.
"""
import json, subprocess, sys

video, plan_f, out = sys.argv[1:4]
plan = json.load(open(plan_f))
has_audio = "audio" in subprocess.run(
    ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", video],
    capture_output=True, text=True).stdout
cmd = ["ffmpeg", "-v", "error", "-y", "-i", video]
for p in plan:
    cmd += ["-i", p["file"]]
parts, labels = [], []
if has_audio:
    labels.append("[0:a]")
for i, p in enumerate(plan, start=1):
    ms = int(p["t"] * 1000)
    parts.append(f"[{i}:a]adelay={ms}|{ms},volume={p.get('gain_db', -6)}dB[s{i}]")
    labels.append(f"[s{i}]")
parts.append("".join(labels) + f"amix=inputs={len(labels)}:normalize=0:duration=first,alimiter=limit=0.95[a]")
cmd += ["-filter_complex", ";".join(parts), "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", out]
subprocess.run(cmd, check=True)
print(out)
