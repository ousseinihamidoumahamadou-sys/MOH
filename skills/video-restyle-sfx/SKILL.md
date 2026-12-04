---
name: video-restyle-sfx
description: Remonte une vidéo dans le style d'une vidéo de référence (motion design, typographie, transitions, couleurs), en Full HD, calée image par image sur la bande-son d'origine, puis ajoute des bruitages (whoosh, pop, impact, ding) placés exactement sur chaque animation, sans aucun décalage son/image. Utilise ce skill dès que l'utilisateur envoie deux vidéos et veut que l'une « ressemble » à l'autre, demande de « refaire / arranger / améliorer » une pub ou une vidéo motion design comme un exemple, veut une version 1080p/4K, se plaint d'un décalage voix/son/image, ou veut ajouter du sound design / des effets sonores / SFX à un montage (même sans dire « skill » ni « Remotion »). Restyle a video after a reference video, frame-locked to the original audio, with synced sound effects.
---

# Video restyle + SFX synchronisés

Ce skill transforme une vidéo **originale** pour qu'elle reprenne le style d'une vidéo de **référence**. La vidéo est reconstruite dans Remotion en 1920×1080. La bande-son d'origine est gardée telle quelle : c'est elle qui donne le tempo, donc rien ne se décale. Ensuite, on peut ajouter une couche de bruitages synthétisés, placés sur les mêmes timecodes que les animations.

Réponds à l'utilisateur dans sa langue (souvent le français), avec des mots simples : pas de « JSON », « lag », « LUFS » sans explication.

## Le principe qui évite tout décalage

La sync casse quand on déplace, coupe ou étire l'audio. Ici, on fait l'inverse :
- La **bande-son originale reste intacte** et sert d'horloge. Même durée, même premier échantillon.
- On relève dans l'original l'instant de chaque événement visuel (texte qui apparaît, logo, coupe). Ces instants correspondent presque toujours aux bruitages et aux voix déjà présents dans le son. Chaque nouvelle animation est placée **sur le même timecode**.
- On vérifie à la fin, par mesure, que le décalage vaut **0 échantillon**. Comme on ne peut pas écouter, on ne se fie pas à son oreille.

Si l'utilisateur veut changer l'ordre ou la durée des plans, préviens-le que la voix ou la musique devra être remontée aussi. Dans ce cas, coupe toujours sur les mêmes timecodes à l'image et au son.

## Workflow

### 1. Analyser les deux vidéos
```bash
python3 -I <skill>/scripts/analyze_video.py REF.mp4 WORK/ref
python3 -I <skill>/scripts/analyze_video.py ORIG.mp4 WORK/orig --fps 4 --frames 1.3,4.8,8.6,12.6
```
Le script donne : la durée, la résolution, les coupes de plan, les attaques audio (onsets), le tempo, le volume (LUFS), une planche de vignettes horodatées et des images pleine résolution. **Regarde les planches avec Read.** C'est là qu'on comprend tout.

- **Référence** : liste ses traits de style concrets. Couleur de fond, police et graisse, place et taille des textes, manière dont les mots apparaissent, transitions, mouvements de caméra, effets de lumière, carte de fin. `references/style-playbook.md` donne la traduction de chaque trait en technique Remotion.
- **Original** : écris une **timeline en secondes** de chaque événement visuel (par ex. « 0,25 "AU" tape ; 2,77 logo ; 5,58 carte 1 ; 8,0→8,5 compteur »). Recoupe-la avec les onsets audio : ce sont les points de sync.
- La voix ne peut pas toujours être transcrite (le modèle Whisper n'est pas toujours téléchargeable). Ce n'est pas bloquant, puisque l'audio n'est pas modifié. Mentionne-le simplement.

### 2. Extraire les éléments réutilisables de l'original
- **Plans vidéo** (aériens, ambiances) : recadre avec ffmpeg pour **exclure le texte incrusté**. Vérifie sur plusieurs vignettes : le texte bouge souvent pendant l'animation. Ensuite, mets à l'échelle en 1920×1080 avec `-vf crop=...,scale=1920:1080:flags=lanczos`. Un léger flou et un assombrissement masquent l'agrandissement.
- **Logo, icônes** sur fond uni : calcule l'alpha à partir de la distance à la couleur du fond, en numpy, et recolore en blanc pour un fond sombre. Monte le seuil si la trame du fond ressort.
- **Objet animé sur fond uni** (téléphone, produit) :
  `python3 -I scripts/cutout_bg.py "frames/*.png" public/obj --hue H1 H2` donne une séquence WebP détourée. Mesure d'abord la teinte HSV du fond.
- **Textes** : ne les découpe pas. **Réécris-les** en vraie typographie : c'est plus net en 1080p et ça permet l'effet mot par mot. Wordmark de marque : recrée-le en police (Poppins, Inter) quand c'est possible.
- Garde le son d'origine : `ffmpeg -i ORIG -vn -c:a pcm_s16le -ar 48000 public/audio.wav`.
- Garde la signature ou l'outro de l'auteur (logo studio, « DESIGN BY … ») si l'original en a une.

### 3. Reconstruire dans Remotion
```bash
bash <skill>/scripts/setup_remotion.sh WORK/proj
```
Ce script crée le projet, installe Inter et Poppins en local et pointe Remotion vers le Chromium déjà installé (le téléchargement de Remotion est souvent bloqué).

Pars de `assets/example-djogolzone/Composition.tsx`, un exemple complet qui a fonctionné. Réutilise ses briques :
- `Word` : mot qui apparaît par flou et montée, puis passe du gris au blanc.
- `envelope` : entrée et sortie floues autour d'une coupe.
- `DarkStage` : fond noir avec halo de couleur et vignettage.
- `Watermark`, la fonction `k()` (interpolate avec clamp et easing) et la fonction `s()` (secondes vers frames).
- Un composant par scène, chacun affiché sur sa fenêtre `[début, fin]` en secondes absolues. Les timecodes viennent de la timeline de l'étape 1.
- `<Audio src="audio.wav" />` à la racine. La composition dure exactement `round(durée_audio × fps)`.

Règles Remotion : anime uniquement avec `useCurrentFrame()` et `interpolate()`, jamais de CSS transition ou animation. Les vidéos passent par `<OffthreadVideo>` dans une `<Sequence>`, et les séquences d'images par `<Img src={staticFile(...)}>` dont l'index dépend de la frame.

Vérifie avant le rendu complet : rends 8 à 12 images clés (`npx remotion still <Comp> out.jpg --frame=N`), assemble-les en planche avec ffmpeg et regarde-la. Corrige ce qui suit : éléments coupés par le bord, texte incrusté visible, fonds trop sombres, halos qui mangent le texte.

```bash
npx remotion render <Comp> out.mp4 --codec=h264 --crf=14 --audio-codec=aac --audio-bitrate=320k --pixel-format=yuv420p
python3 -I <skill>/scripts/sync_check.py ORIG.mp4 out.mp4      # doit afficher lag: 0 samples
```
Fais ensuite une planche de vignettes du rendu et compare les timecodes avec ceux de l'original.

### 4. Bruitages synchronisés (si demandés, ou proposés en option)
1. Écris une **feuille de cues** (`cues.json`) : un bruitage par événement visuel, au même timecode que l'animation. Le format et les types disponibles sont en tête de `scripts/make_sfx.py`, et un exemple complet se trouve dans `assets/example-djogolzone/cues.json`. Repères :
   - whoosh sur les transitions ; démarre-le un peu avant la coupe pour que son sommet tombe dessus ;
   - riser avant une révélation, impact et shimmer sur un éclair ou un logo ;
   - pop sur chaque carte ou bouton, ticks sur un compteur ou sur les mots d'une phrase, ding sur une validation ✓ ;
   - n'en mets pas partout : l'original a souvent déjà ses propres bruitages, mesure-les avec les onsets.
2. Lance la génération et le mélange :
   ```bash
   python3 -I scripts/make_sfx.py cues.json sfx.wav --match public/audio.wav
   python3 -I scripts/mix_sfx.py public/audio.wav sfx.wav mix.wav --sfx-gain 9
   ffmpeg -i out.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k out_SFX.mp4
   python3 -I scripts/sync_check.py ORIG.mp4 out_SFX.mp4
   ```
   **N'utilise pas `alimiter` de ffmpeg** : sa look-ahead retarde le son d'environ 2 ms. `mix_sfx.py` limite le son sans aucun retard.
3. Vise des bruitages 10 à 20 dB sous la musique, et plus forts dans les silences. Tu ne peux pas écouter : dis à l'utilisateur de vérifier le volume, et propose de monter ou baisser `--sfx-gain`.
4. Si l'utilisateur veut de vrais sons enregistrés (Openverse, Freesound…) et que le réseau les bloque, nomme l'hôte bloqué (par ex. `api.openverse.org`) et explique comment l'autoriser dans les réglages réseau. Ne présente jamais des sons synthétisés comme des sons téléchargés.

### 5. Livraison
- Mets le MP4 final dans le dossier du projet, par ex. `output/<Nom>_FullHD_1080p.mp4`, et envoie-le (avec SendUserFile s'il est disponible). Garde aussi la version sans bruitages.
- Contrôle avec ffprobe : 1920×1080, la même durée que l'original, le son en AAC à 48 kHz.
- Résume dans la langue de l'utilisateur : un tableau scène par scène avec les timecodes, la preuve de sync (« décalage mesuré : 0 ms ») et les limites honnêtes. Par exemple : éléments venus d'une source 720p moins nets que les textes, voix non vérifiée, texte ajouté qui n'était pas dans l'original.
- Signale tout texte que tu as **inventé** (une phrase d'accroche par exemple), pour que l'utilisateur valide.

## Pièges connus
Lis `references/pitfalls.md` avant de commencer. Il contient les problèmes déjà rencontrés et leurs solutions : Chrome de Remotion bloqué, latence d'alimiter, texte incrusté dans les plans, objet coupé par le recadrage, poids des séquences PNG, et le `rm -rf` sur des chemins en variable refusé par le garde-fou.
