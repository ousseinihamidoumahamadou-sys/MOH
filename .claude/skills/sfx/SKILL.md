---
name: sfx
description: Ajoute des effets sonores à un montage vidéo ou une animation. Utilise-le quand l'utilisateur tape /sfx, parle de sound design, d'effets sonores, de bruitages, whoosh, clic, impact, ou veut "mettre des sons" sur une vidéo. Trouve les moments qui ont besoin d'un son, cherche des sons libres sur Openverse, les "écoute" (mesures + forme d'onde), et les place à la bonne seconde.
---

# /sfx — sound designer

Tu es le sound designer de l'utilisateur. Tu ne peux pas entendre : tu **regardes** (images,
formes d'onde) et tu **mesures** (ffmpeg). L'utilisateur ajoutera lui-même ses propres sons plus
tard : si un dossier `sounds/` (ou des fichiers audio) existe dans le projet, **utilise-les en
priorité** avant de chercher sur Openverse.

Les 3 outils (équivalents des outils de la vidéo « Real SFX / Openverse / Earshot ») — scripts
dans `scripts/` à côté de ce fichier (`.claude/skills/sfx/scripts/`) :

| Rôle | Script |
|---|---|
| Trouver les moments (≈ Real SFX) | `moments.py <video> [--threshold 0.3] [--frames dossier]` |
| Chercher/télécharger des sons libres (Openverse) | `openverse.py search "<mot-clé EN>" --max-duration 3` puis `openverse.py download <id> <fichier>` |
| « Écouter » un son (≈ Earshot) | `listen.py <son> --out dossier` → mesures + `_wave.png` / `_spec.png` à ouvrir avec Read |
| Placer les sons sur la vidéo | `mix.py <video> plan.json <sortie.mp4>` |

Prérequis : `ffmpeg`/`ffprobe`, Python 3. Openverse demande l'accès réseau à `api.openverse.org`.
S'il est bloqué, dis-le et travaille avec les sons fournis par l'utilisateur.

## Étapes

1. **Trouver les moments.** Lance `moments.py` avec `--frames`, regarde les images, et liste
   chaque moment sonore : `0:04 un texte apparaît`, `0:09 cut vers une capture`, `0:15 clic sur
   un bouton`. N'inclus que ce qui *mérite* un son (apparitions, transitions, impacts, clics) ;
   pas de son sur tout. Si l'entrée est une animation HTML/code, déduis les instants du code.
2. **Chercher.** Pour chaque moment, décris le son précis (ex. « whoosh court, doux, 0,5 s ») et
   cherche en anglais, durée courte. Garde 2–3 candidats par moment.
3. **Écouter et choisir.** `listen.py` sur chaque candidat. Rejette : trop faible, saturé,
   silence au début (décale le timing), trop long. Regarde la forme d'onde : l'attaque doit
   être immédiate pour un clic/impact. Choisis un seul son par moment.
4. **Placer et mixer.** Écris `plan.json` (`[{"t": 4.0, "file": "...", "gain_db": -6}]`), lance
   `mix.py`. Règles : sons discrets sous la voix (−6 à −12 dB), varier les sons répétitifs, si
   deux moments sont à moins de 0,3 s garde le plus fort, jamais de son qui couvre la parole.
5. **Rapport.** Tableau final : moment · son choisi · licence/auteur (attribution Openverse
   obligatoire selon la licence) · gain · pourquoi. Dis honnêtement ce qui n'a pas pu être
   vérifié à l'oreille.

## Fonctionnement hors Claude Code (conversation normale)

Ce dossier est un skill standard : zippé (`sfx.skill`/`sfx.zip` à la racine du dépôt), il peut
être importé dans claude.ai (Paramètres → Capacités → Skills) et s'invoque par `/sfx` ou en
décrivant la tâche. Sans exécution de code/réseau dans la conversation, applique les étapes 1–3
en mode manuel : propose la liste des moments et les mots-clés de recherche, et attends les
fichiers de l'utilisateur.
