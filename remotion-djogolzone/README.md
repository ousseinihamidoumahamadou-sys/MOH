# DjogolZone – montage 1080p (style de la vidéo de référence)

Composition Remotion `DjogolZone` (1920x1080, 30 fps, 15 s).
La bande-son d'origine (`public/audio.wav`) est conservée telle quelle ; chaque animation
est placée sur le même timecode que dans le montage original, donc pas de décalage.

```bash
npm i
npx remotion render DjogolZone out/DjogolZone_FullHD_1080p.mp4 --codec=h264 --crf=14 --audio-codec=aac --audio-bitrate=320k
```

`remotion.config.ts` pointe vers le Chromium du conteneur (`/opt/pw-browsers/chromium_headless_shell`) :
supprimez cette ligne sur une autre machine.

## Bruitages (version `_SFX`)

`sound-design/make_sfx.py` crée les bruitages (whoosh, riser, impact, pop, tick, ding, shimmer)
directement sur le serveur, placés sur les mêmes timecodes que les animations, dans `public/sfx.wav`.
`sound-design/mix.py` les mélange à la bande-son d'origine (+9 dB sur les bruitages, limiteur
calculé à l'avance, donc **sans aucun retard**) :

```bash
python3 sound-design/make_sfx.py public/sfx.wav
python3 sound-design/mix.py public/audio.wav public/sfx.wav mix.wav 9
ffmpeg -i out/DjogolZone_FullHD_1080p.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k out/DjogolZone_FullHD_1080p_SFX.mp4
```
