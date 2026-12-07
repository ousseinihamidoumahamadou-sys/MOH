#!/usr/bin/env python3
"""« Écouter » un son quand on ne peut pas l'entendre : mesures + images à regarder.

  listen.py <son> [--out dossier]

Donne durée, volume (pic / moyen), silence au début/fin, et écrit
<out>/<nom>_wave.png (forme d'onde) et <nom>_spec.png (spectrogramme) à ouvrir avec Read.
Verdict : OK / à rejeter, avec la raison.
"""
import argparse, os, re, subprocess, json

ap = argparse.ArgumentParser(); ap.add_argument("sound"); ap.add_argument("--out", default="listen_out")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
base = os.path.splitext(os.path.basename(a.sound))[0]

dur = float(json.loads(subprocess.run(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", a.sound],
    capture_output=True, text=True).stdout)["format"]["duration"])
err = subprocess.run(["ffmpeg", "-hide_banner", "-i", a.sound, "-af",
                      "volumedetect,silencedetect=n=-45dB:d=0.15", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
g = lambda k: (re.search(k + r": (-?[0-9.]+) dB", err) or [None, None])[1]
mean, peak = g("mean_volume"), g("max_volume")
starts = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", err)]
ends = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", err)]
lead = ends[0] if starts and starts[0] < 0.05 and ends else 0.0
tail_silent = bool(starts) and (len(starts) > len(ends))
tail = dur - starts[-1] if tail_silent else 0.0

subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.sound, "-filter_complex",
                "showwavespic=s=900x200:colors=orange", "-frames:v", "1", f"{a.out}/{base}_wave.png"])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.sound, "-lavfi",
                "showspectrumpic=s=900x300:legend=0", f"{a.out}/{base}_spec.png"])

problems = []
if peak is not None and float(peak) < -24: problems.append("trop faible")
if peak is not None and float(peak) > -0.5: problems.append("sature/clippe")
if lead > 0.25: problems.append(f"{lead:.2f}s de silence au début (décale le timing)")
if tail > 1.0: problems.append(f"{tail:.2f}s de silence à la fin")
print(f"durée {dur:.2f}s | pic {peak} dB | moyen {mean} dB | silence début {lead:.2f}s fin {tail:.2f}s")
print("images :", f"{a.out}/{base}_wave.png", f"{a.out}/{base}_spec.png")
print("verdict :", "OK" if not problems else "à rejeter -> " + "; ".join(problems))
