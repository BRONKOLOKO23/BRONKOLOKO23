# Et si les dinosaures étaient encore là ? — vidéo TikTok 9:16 (30 s)

Vidéo d'animation 2D cartoon (1080×1920, 30 fps, 30 s) générée entièrement par code :
dessins vectoriels sur canvas (personnages, ville, effets), sous-titres FR animés, musique et bruitages synthétisés.

**Fichier final : `et-si-les-dinosaures.mp4`**

## Personnages
- **Rex** : petit T-rex vert, écharpe rouge, sac à dos bleu, toujours pressé.
- **Le Brachiosaure** : énorme dino jaune endormi qui bloque toute la rue.
- **Le Patron** : Tricératops orange grognon avec toque de boulanger.

## Découpage
| Temps | Scène |
|---|---|
| 0–3 s | Accroche : titre animé, ville pleine de dinos, Rex court vers l'arrêt, zoom rapide sur son visage paniqué |
| 3–8 s | Bus bondé, squash & stretch, la queue du Stégosaure fait éclater un ballon : **POP !** |
| 8–14 s | Brachiosaure qui ronfle au milieu de la route, klaxons, Rex regarde sa montre (9:00) et hurle |
| 14–20 s | Course dans la ville : saut par-dessus des voitures, glissade sous le Ptéro-livreur, lignes de vitesse |
| 20–25 s | Rex entre en trombe dans la boulangerie vide, se cache derrière les croissants, ouf ! |
| 25–30 s | Twist au ralenti : le patron arrive encore plus en retard, couvert de farine — « Désolé, j'étais coincé dans le trafic ! » — Rex sourit à la caméra, « Suis-moi pour la suite ! » |

## Régénérer
```bash
pip install numpy scipy            # audio
python3 audio.py audio.wav          # musique + bruitages
node render.js video.mp4 30 0 30    # images (Playwright + Chromium) -> mp4
ffmpeg -i video.mp4 -i audio.wav -c:v copy -c:a aac -b:a 192k -shortest et-si-les-dinosaures.mp4
```
Aperçu interactif : ouvrir `index.html` dans un navigateur et cliquer (avec le son).
`node render.js --stills dossier 1.5 12 28` exporte des images fixes à des instants donnés.

Polices : Luckiest Guy (Apache 2.0) et Bangers (OFL), dans `fonts/`.
