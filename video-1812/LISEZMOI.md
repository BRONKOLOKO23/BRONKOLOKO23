# La guerre de 1812 : vidéo TikTok animée

- **guerre-1812-voix.mp4** : la vidéo finale AVEC la voix off française.
- **guerre-1812.mp4** : la même vidéo sans aucun son.
- **voix-off.m4a** : la voix off seule (45 s), à mettre sur une piste séparée dans CapCut si tu veux régler son volume.
- **voix.py** : le script qui fabrique la voix off (voix « Henri », synthèse vocale Microsoft Edge).
- **index.html** : la page de prévisualisation.
- **export.js** : le script qui fabrique le MP4.
- **lib/anim.js** : toute l'animation (caméra, flèches, textes, horaires des scènes).
- **lib/geo.js** : les vraies données de carte (Natural Earth 1:10m, domaine public).
- **captures/** : quelques images de contrôle.

## 1. Voir l'animation (rien à installer)

Double-clique sur **index.html** : la page s'ouvre dans Safari ou Chrome.
- Clique sur **▶ Lecture** (ou appuie sur la barre d'espace).
- La barre de défilement permet d'aller à n'importe quel moment.
- La voix off joue en même temps (case « Voix off »).
- Coche **« Montrer les zones cachées par TikTok »** pour voir en rose les zones que les boutons TikTok recouvrent. Ce rose n'apparaît jamais dans le MP4.

## 2. Refaire le MP4 sur ton iMac (seulement si tu modifies l'animation)

Ouvre l'application **Terminal** (Cmd + Espace, tape « Terminal », puis Entrée).

**Une seule fois**, installe les outils (copie-colle chaque ligne puis appuie sur Entrée) :

```bash
# 1) Homebrew (le gestionnaire d'outils pour Mac), s'il n'est pas déjà installé :
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
# 2) Node.js et ffmpeg :
brew install node ffmpeg
```

Ensuite, place-toi dans le dossier (tape `cd `, avec un espace, puis glisse le dossier **video-1812** dans le Terminal et appuie sur Entrée) :

```bash
npm install                       # une seule fois : installe Playwright
npx playwright install chromium   # une seule fois : installe le navigateur qui sert à filmer
npm run export                    # fabrique guerre-1812.mp4 (quelques minutes)
```

Pour faire seulement des captures d'écran de contrôle (dans `captures/`) :

```bash
npm run captures
```

## 3. Modifier le contenu

Tout se trouve dans **lib/anim.js** :
- `TEXTS` : les gros textes et leurs horaires (en secondes).
- `CAM` : les mouvements de caméra.
- `ARROWS` : les flèches (bleu = Américains, rouge = Britanniques et Canadiens).
- `ICONS` : les batailles (épées croisées) et les incendies.

Après une modification, recharge **index.html** pour vérifier, puis relance `npm run export`.

## 4. Changer la voix off

Les phrases et leur moment d'apparition se trouvent dans la liste `REPLIQUES` de **voix.py**.
Une seule fois : `pip3 install edge-tts` (il faut une connexion internet).
Ensuite, dans le dossier : `python3 voix.py`. Le script refait **voix-off.m4a** et **guerre-1812-voix.mp4**.
Pour un accent québécois : `python3 voix.py --voix fr-CA-AntoineNeural` (ou `fr-CA-ThierryNeural`, `fr-CA-SylvieNeural` pour une voix de femme).
