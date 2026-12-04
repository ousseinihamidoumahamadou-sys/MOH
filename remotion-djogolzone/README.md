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
