#!/usr/bin/env python3
"""Openverse audio : chercher et télécharger des sons libres (stdlib uniquement).

  openverse.py search "whoosh" [--max-duration 3] [--limit 10] [--category sound_effect]
  openverse.py download <id|url> <sortie.mp3>

Sans clé API (limites anonymes). Garde la licence/crédit affichés pour l'attribution.
"""
import argparse, json, sys, urllib.parse, urllib.request

API = "https://api.openverse.org/v1/audio/"
UA = {"User-Agent": "sfx-skill/1.0"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30)


def search(a):
    p = {"q": a.query, "page_size": min(a.limit * 3, 50), "category": a.category}
    data = json.load(get(API + "?" + urllib.parse.urlencode(p)))
    n = 0
    for r in data.get("results", []):
        dur = (r.get("duration") or 0) / 1000
        if a.max_duration and dur and dur > a.max_duration:
            continue
        print(json.dumps({
            "id": r["id"], "title": r.get("title"), "duration_s": round(dur, 2),
            "license": f'{r.get("license")} {r.get("license_version") or ""}'.strip(),
            "creator": r.get("creator"), "url": r.get("url"),
            "page": r.get("foreign_landing_url"),
        }, ensure_ascii=False))
        n += 1
        if n >= a.limit:
            break
    if n == 0:
        print("aucun résultat (essaie un autre mot-clé en anglais)", file=sys.stderr)


def download(a):
    url = a.ref
    if not url.startswith("http"):
        url = json.load(get(API + a.ref + "/"))["url"]
    with get(url) as r, open(a.out, "wb") as f:
        f.write(r.read())
    print(a.out)


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(required=True)
s = sub.add_parser("search"); s.add_argument("query")
s.add_argument("--max-duration", type=float, default=0)
s.add_argument("--limit", type=int, default=10)
s.add_argument("--category", default="sound_effect"); s.set_defaults(f=search)
d = sub.add_parser("download"); d.add_argument("ref"); d.add_argument("out"); d.set_defaults(f=download)
a = ap.parse_args(); a.f(a)
