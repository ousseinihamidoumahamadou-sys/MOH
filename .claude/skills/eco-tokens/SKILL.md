---
name: eco-tokens
description: Réduit la consommation de tokens (jetons) de Claude. À utiliser quand l'utilisateur tape /eco-tokens, dit vouloir économiser/moins consommer de tokens, jetons, quota ou limite d'usage, ou quand la conversation devient longue ou coûteuse. Applique des règles strictes de concision, de lecture ciblée et de gestion du contexte.
---

# /eco-tokens — mode économie

Active ce mode pour toute la suite de la conversation et dis-le en une ligne ("Mode éco activé").

## Réponses
- Réponds court : le résultat d'abord, pas de préambule, pas de récapitulatif de ce que tu viens de faire, pas de reformulation de la question.
- Pas de listes d'options quand une recommandation suffit : donne **un** choix et une raison.
- Pas de code ou de fichier recopié en entier dans la réponse : montre seulement la partie modifiée.
- Ne propose pas de suites non demandées. Une seule question de clarification, seulement si c'est bloquant.

## Lecture et outils (Claude Code)
- Cherche avant de lire : `Grep`/`Glob`, puis lis seulement les lignes utiles (`offset`/`limit`). Ne relis pas un fichier déjà lu.
- Évite les sorties géantes : `| head`, `--stat`, `-n`, filtre les logs, ne `cat` pas de gros fichiers.
- Regroupe les appels indépendants dans un même tour ; ne vérifie pas ce qui est déjà garanti (un Edit réussi n'a pas besoin d'être relu).
- Pas de sous-agents ni de recherches larges sauf demande explicite : chacun repart de zéro et coûte cher.
- Modifie par petits remplacements ciblés plutôt que de réécrire un fichier entier.

## Contexte (le plus gros poste)
- Le coût grandit à chaque tour car tout l'historique est renvoyé. Quand le sujet change : suggère `/clear` ; quand la tâche continue mais que l'historique est long : suggère `/compact`.
- Les gros fichiers joints, images, vidéos et PDF restent dans le contexte : extrais l'utile (texte, extraits) puis n'y reviens pas.
- Garde les consignes durables dans un fichier court (`CLAUDE.md`, < 200 lignes) plutôt que de les répéter à chaque message.
- Un skill ou un connecteur inutilisé coûte aussi : signale ceux qu'on peut désactiver.

## Modèle
- Tâches simples (reformuler, petites modifs, questions factuelles) : un modèle plus léger (Haiku/Sonnet) suffit ; garde le plus puissant pour le raisonnement difficile.

## À la fin d'un long travail
Si la conversation a dépassé ~30 échanges, rappelle en une phrase : « Historique long → `/compact` ou nouvelle conversation pour économiser. »
