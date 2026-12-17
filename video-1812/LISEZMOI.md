# La guerre de 1812 : vidéo TikTok animée (70 s)

Contenu : globe qui plonge vers l'Amérique · citation de Jefferson · carte « VS » des populations ·
Détroit · Queenston Heights · York · Montréal · Washington en feu · la tornade · Baltimore et l'hymne américain ·
traité de Gand · bonus La Nouvelle-Orléans · final avec feuilles d'érable.

- **guerre-1812-voix.mp4** : la vidéo finale AVEC la voix off française et les effets sonores.
- **guerre-1812.mp4** : la même vidéo sans aucun son.
- **voix-off.m4a** : la voix off seule (45 s).
- **effets-sonores.m4a** : les effets seuls (whoosh, explosions, feu, carillon…).
- **son-complet.m4a** : voix + effets mixés.
- **son.py** : le script qui fabrique la voix (voix « Henri », synthèse vocale Microsoft Edge), les effets sonores et la vidéo finale.
- **events.json** : les moments des effets sonores (créé automatiquement par l'export).
- **index.html** : la page de prévisualisation.
- **export.js** : le script qui fabrique le MP4.
- **lib/anim.js** : toute l'animation (caméra, flèches, textes, horaires des scènes).
- **lib/geo.js** : les vraies données de carte (Natural Earth 1:10m, domaine public).
- **captures/** : quelques images de contrôle.

## 1. Voir l'animation (rien à installer)

Double-clique sur **index.html** : la page s'ouvre dans Safari ou Chrome.
- Clique sur **▶ Lecture** (ou appuie sur la barre d'espace).
- La barre de défilement permet d'aller à n'importe quel moment.
- Le son (voix + effets) joue en même temps (case « Son »).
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
npm run export                    # fabrique guerre-1812.mp4 (image, environ 8 minutes)
pip3 install edge-tts numpy       # une seule fois
python3 son.py                    # ajoute voix + effets -> guerre-1812-voix.mp4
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
- `SHIPS`, `ROCKETS`, `STORM` : les navires, les fusées de Baltimore, l'orage et la tornade.
- `VS`, `QUOTE`, `STAMPS` : la carte des populations, la citation, les tampons lieu + date.

Après une modification, recharge **index.html** pour vérifier, puis relance `npm run export`.

## 4. Changer la voix off ou les effets

Les phrases et leur moment d'apparition se trouvent dans la liste `REPLIQUES` de **son.py**.
Une seule fois : `pip3 install edge-tts numpy` (il faut une connexion internet).
Ensuite, dans le dossier : `python3 son.py`. Le script refait la voix, les effets et **guerre-1812-voix.mp4**.
Les effets sonores sont calculés par le script (aucun fichier à télécharger, libres de droits) ; leur volume se règle dans `gain = {...}` de **son.py**.
Pour un accent québécois : `python3 son.py --voix fr-CA-AntoineNeural` (ou `fr-CA-ThierryNeural`, `fr-CA-SylvieNeural` pour une voix de femme).
