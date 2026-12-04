# Pièges rencontrés et solutions

- **Remotion n'arrive pas à télécharger Chrome** (`remotion.media` bloqué) : ajoute
  `Config.setBrowserExecutable("/opt/pw-browsers/chromium_headless_shell")` dans `remotion.config.ts`
  (`setup_remotion.sh` le fait déjà). Ne lance pas `playwright install`.
- **Décalage de ~2 ms après le mixage** : c'est la look-ahead d'`alimiter`. Utilise `scripts/mix_sfx.py`
  (limiteur calculé hors ligne, sans retard), puis vérifie avec `sync_check.py` que le décalage vaut 0.
- **Modèle Whisper ou faster-whisper non téléchargeable** (huggingface bloqué) : on ne peut pas
  transcrire la voix. Ce n'est pas bloquant si l'audio reste intact. Dis-le à l'utilisateur.
- **Texte incrusté dans les plans réutilisés** : recadre la zone sans texte, en vérifiant TOUTES les vignettes
  du plan (le texte et les petits éléments, comme une barre de drapeau, bougent pendant l'animation).
  Repère les coordonnées sur une image pleine résolution.
- **Objet détouré coupé en haut ou en bas** : l'objet bouge et sort de la zone de recadrage. Recadre sur toute
  la hauteur, puis contrôle la boîte englobante de l'alpha sur plusieurs images. N'utilise que les images où
  l'objet est entier, et fais son entrée toi-même dans Remotion.
- **Images de transition** dans la séquence extraite (la scène d'avant ou d'après visible dans la plage) :
  limite l'index des images aux seules images propres.
- **Projet trop lourd** (séquences PNG à ~1 Mo par image) : passe en WebP qualité 95
  (`cutout_bg.py --fmt webp`). L'image reste identique (SSIM 0,999) et le projet est environ 10 fois plus léger.
- **Halos qui mangent le texte** : opacité ≤ 0,6, tailles de 220 à 340 px, et fais-les apparaître seulement
  au moment de la convergence.
- **Fonds aériens trop sombres** : `brightness` entre 0,55 et 0,65 pour une ambiance sombre mais lisible.
- **`rm -rf $VAR/*` refusé** par le garde-fou de Claude Code : écris dans un nouveau dossier au lieu
  de vider l'ancien.
- **Polices** : celles du système ne sont pas garanties dans le Chrome headless. Charge-les avec
  `@remotion/fonts` `loadFont` depuis `public/fonts` (fichiers `@fontsource`).
- **Vérification visuelle** : `ffmpeg -vf "fps=4,scale=320:-1,drawtext=...%{pts\:flt}...,tile=8x8"` sur l'original
  et sur le rendu, puis compare les timecodes vignette par vignette.
