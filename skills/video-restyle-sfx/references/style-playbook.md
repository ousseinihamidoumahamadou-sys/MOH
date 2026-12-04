# Traduire un style de référence en techniques Remotion

Pour chaque trait observé dans la référence, voici la technique à utiliser. Les exemples renvoient
à `assets/example-djogolzone/Composition.tsx`.

| Trait vu dans la référence | Technique |
|---|---|
| Fond noir « Apple », halo de couleur doux | `DarkStage` : `#040406` + `radial-gradient` teinté (opacité 0,25–0,35) + vignettage |
| Titres simples, SF Pro / Inter, blancs | Inter 600, `letterSpacing: -0.025em`, tailles 100–150 px pour un titre, 46–56 px pour une légende |
| Mots qui apparaissent un par un | `Word` : opacité 0→1 (7 frames), flou 14→0 px, translateY 18→0 px, décalé de 0,05–0,07 s par mot |
| Mots gris qui « s'allument » en blanc | `Word hlAt=` : `interpolateColors` de `#5c5c63` vers `#f5f5f7`, avec un text-shadow léger (`glow`) |
| Liste « Free. / No ads. / No subscriptions. » qui s'éclaire | même `Word`, un `hlAt` par ligne, calé sur les accents de la musique |
| Légende courte en haut d'un écran d'interface | texte de 46 px à `top: 110`, avec mise en évidence progressive |
| Icônes ou couleurs qui fusionnent en une boule de lumière | `Blob` : cercles `blur(70px)` en `mixBlendMode: screen` qui convergent vers le centre |
| Éclair blanc ou étoile de rayons avant le logo | `radial-gradient` blanc (pic en 3 frames, puis décroissance) + `repeating-conic-gradient` masqué en anneau, en rotation lente |
| Logo qui sort du flou | flou 26→0 px, échelle 1,6→1, rotation −25→0°, puis le wordmark se dévoile avec un masque `linear-gradient` |
| Captures d'interface en perspective | conteneur `perspective: 1600` + `rotate: "x 14deg"` → `6deg` sur la durée, ombre portée + halo |
| Zoom lent permanent (« push-in ») | `scale` de 1,00 à 1,05–1,07 en linéaire sur toute la scène |
| Transitions en fondu flouté | `envelope(f, début, fin)` : flou 16 px + opacité sur 5–6 frames autour de la coupe d'origine |
| Compteur qui monte | `Math.round(k(f,[a,b],[5,15],Easing.out(Easing.cubic)))`, chiffres tabulaires, lueur à l'arrivée |
| Coche ou bouclier qui se dessine | SVG avec `pathLength={1}`, `strokeDasharray={1}`, `strokeDashoffset={1-p}` |
| Carte de fin (logo + url + plateformes) | logo, wordmark, badges « Disponible sur » en pilules à bord fin |
| Filigrane discret | `Watermark` : 17 px, espacement 0,32em, blanc à 55 % |

## Méthode
1. Décris la référence en 6 à 10 traits concrets (c'est le tableau ci-dessus).
2. Associe chaque scène de l'original à une scène type de la référence (accroche, révélation du logo,
   fonctionnalités, preuve de confiance, appel à l'action, signature).
3. Garde le **message** et les **timecodes** de l'original. Change seulement la mise en forme.
4. Garde la couleur de marque en accent (halo, petite barre de drapeau), mais ne la mets pas en aplat :
   le style de référence repose sur le contraste noir et blanc.
