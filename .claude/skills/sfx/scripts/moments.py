#!/usr/bin/env python3
"""Trouve les moments d'un montage qui méritent un son (coupes, changements d'écran).

  moments.py <video> [--threshold 0.3] [--frames dossier]

Imprime un timestamp par ligne. Avec --frames, sauvegarde une image par moment
(à regarder avec Read) pour décider quel son va avec quoi.
"""
import argparse, re, subprocess, os

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("--threshold", type=float, default=0.3)
ap.add_argument("--frames")
a = ap.parse_args()
cmd = ["ffmpeg", "-hide_banner", "-i", a.video, "-vf",
       f"select='gt(scene,{a.threshold})',showinfo", "-an", "-f", "null", "-"]
err = subprocess.run(cmd, capture_output=True, text=True).stderr
ts = [float(m) for m in re.findall(r"pts_time:([0-9.]+)", err)]
for t in ts:
    print(f"{t:.2f}")
if a.frames:
    os.makedirs(a.frames, exist_ok=True)
    for t in ts:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", a.video, "-frames:v", "1",
                        "-vf", "scale=480:-1", f"{a.frames}/t{t:07.2f}.jpg"])
