# Ne réveille pas le géant

Jeu Roblox pour 10 joueurs : on mine des cristaux sur le dos d'un géant endormi. Trop de bruit, et il se réveille.

## Ouvrir le jeu dans Roblox Studio
1. Téléchargez `NeReveillePasLeGeant.rbxlx` et le dossier `modeles`.
2. Double-cliquez sur `NeReveillePasLeGeant.rbxlx`, puis appuyez sur **Play (F5)**. Le jeu marche déjà, avec des blocs simples.
3. Arrêtez le test. Pour les vrais modèles : onglet **Home > Import 3D**, choisissez `geant.fbx`, puis chaque autre `.fbx`.
4. Dans l'Explorer, glissez tous les modèles importés dans **ServerStorage > Modeles**. Gardez leurs noms.
5. Sélectionnez les morceaux `Geant_...` et mettez **CollisionFidelity** sur **PreciseConvexDecomposition**, pour marcher sur la vraie forme.
6. Relancez **Play**. Le script règle seul la taille et la place de chaque modèle.
7. Après publication, réglez la taille du serveur à **10** dans Creator Hub.

## Commandes
| Action | PC | Téléphone |
|---|---|---|
| Miner fort (rapide, bruyant) | E | bouton |
| Miner doucement (lent, discret) | F | bouton |
| Marcher discrètement | C | bouton |
| S'accrocher pendant le réveil | garder G | bouton |
| Déposer le butin | E près d'une tente | bouton |

## Fichiers
- `scripts/Reglages.luau` : tous les nombres du jeu (bruit, durées, bascule...).
- `scripts/Mouvement.luau` : les mouvements du géant.
- `scripts/assembler.py` : refait le fichier `.rbxlx` après un changement de script.
- `blender/` : programmes qui créent la scène, les images et les modèles.
