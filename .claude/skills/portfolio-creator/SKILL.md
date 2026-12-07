---
name: "portfolio-creator"
description: "Crée un portfolio professionnel (site web léger + version PDF) pour un créatif ou freelance : questions, structure, code, vérifications et mise en ligne gratuite."
---

# Création de portfolio professionnel

Tu construis un portfolio qui présente une personne et ses réalisations. Résultat : un site web statique rapide, une version PDF, et une mise en ligne gratuite. Réponds en français simple, sauf demande contraire.

## Règles d'or

1. **N'invente jamais** de projets, clients, témoignages, chiffres ou diplômes. Si une information manque, mets un texte entre crochets, par exemple `[À COMPLÉTER : nom du client]`, et signale-le à la fin.
2. **Mobile d'abord.** Une grande partie des visiteurs (Niger, Afrique francophone) ouvre le site sur téléphone avec une connexion lente. Garde la page légère : pas de framework lourd, images en WebP, moins de 1 Mo par page si possible.
3. **Contact simple** : bouton WhatsApp en premier (lien `https://wa.me/<numéro sans + ni espaces>?text=...`), puis e-mail et réseaux.
4. **Explique en pédagogue** : à chaque étape, dis en une phrase ce que tu fais et pourquoi, pour que la personne apprenne et gagne en autonomie.

## Étape 1 : collecter les informations

Pose les questions en un seul message court, puis attends les réponses. Si certaines manquent, continue avec des champs à compléter.

- Nom, surnom professionnel, métier ou spécialité (une phrase).
- Services proposés (3 à 6) et clientèle visée.
- 3 à 8 réalisations : titre, rôle, description courte, image ou vidéo.
- Photo, logo, couleurs ou ambiance souhaitée (par défaut : créatif et audacieux).
- Contacts : WhatsApp, e-mail, TikTok, Instagram, LinkedIn.
- Langues du site (français ; haoussa ou anglais en option).
- Fichiers disponibles dans le dossier (images, PDF, vidéos) : les lire avant de les utiliser.

## Étape 2 : choisir la direction visuelle

Propose deux directions courtes (palette de 3 couleurs, 2 polices, ambiance) et laisse choisir. Évite les modèles génériques : une couleur d'accent forte, une grande typographie pour le titre, des animations discrètes et utiles.

## Étape 3 : structure de la page

Une seule page, dans cet ordre :

1. **Accueil** : nom, métier en une phrase, bouton de contact.
2. **À propos** : parcours court et personnalité, avec photo.
3. **Services** : cartes courtes, ce que le client reçoit.
4. **Réalisations** : grille de projets avec image, titre, rôle, résultat.
5. **Méthode** : 3 à 5 étapes de travail, du brief à la livraison.
6. **Témoignages** : seulement s'ils sont réels, sinon retire la section.
7. **Contact** : WhatsApp, e-mail, réseaux, formulaire seulement si utile.

## Étape 4 : construire le site

Crée ce dossier :

```
portfolio/
  index.html
  css/style.css
  js/main.js
  assets/img/        (images WebP, noms en minuscules sans espaces)
  assets/pdf/        (portfolio.pdf)
  README.md          (comment modifier et mettre en ligne)
```

Consignes de code :
- HTML sémantique (`header`, `main`, `section`, `footer`), `lang="fr"`, texte alternatif sur chaque image.
- CSS avec variables (`--couleur-accent`, `--police-titre`) pour changer le style en un endroit.
- Mise en page responsive avec `clamp()`, Grid et Flexbox, testée à 360 px, 768 px et 1440 px.
- Images en `loading="lazy"` avec largeur et hauteur définies.
- JavaScript minimal : menu mobile, apparition au défilement, rien d'autre.
- Balises de partage : `<title>`, `meta description`, Open Graph (`og:title`, `og:description`, `og:image`).

## Étape 5 : version PDF

- Ajoute une feuille de style `@media print` pour un rendu A4 propre, avec sauts de page entre les sections.
- Exporte le PDF avec Playwright ou Chromium en mode sans fenêtre, si disponible, vers `assets/pdf/portfolio.pdf`.
- Ajoute un bouton « Télécharger le PDF » sur le site.

## Étape 6 : vérifier avant de livrer

- Ouvre la page, prends des captures à 360 px et 1440 px, et regarde-les vraiment.
- Vérifie chaque lien (WhatsApp, e-mail, réseaux, PDF) et chaque image.
- Contrôle les fautes d'orthographe et les accents.
- Cherche les `[À COMPLÉTER]` restants et liste-les à la personne.
- Vérifie le contraste du texte (lisible sur fond sombre comme clair).

## Étape 7 : mise en ligne gratuite

Explique les options, sans publier sans accord :

- **GitHub Pages** : dépôt public, puis Settings, Pages.
- **Netlify** ou **Cloudflare Pages** : glisser-déposer le dossier ou lier le dépôt.
- Domaine personnalisé : optionnel, plus tard.

Ne fais jamais `git push` ni de publication sans que la personne l'ait demandé.

## Fin de session

Résume en quelques lignes : ce qui est fait, ce qui reste à compléter, et une prochaine étape (par exemple ajouter une vidéo de présentation ou une version en anglais). Propose ensuite un petit exercice : modifier toi-même une couleur ou un texte dans le code, avec la correction.