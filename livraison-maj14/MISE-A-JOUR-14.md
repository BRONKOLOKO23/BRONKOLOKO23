# BronkoMarket — Mise à jour 14 (site + bot Discord)

> **Rien n'est en ligne.** Tout est testé en local seulement. Après déploiement, il faut vérifier
> pour vrai : Safari iPhone (site) et ton serveur Discord (bot).
> Cette mise à jour **s'ajoute** à la 13 (voir `MISE-A-JOUR-13.md`, 2FA owner, correctifs, etc.).

## Ce qui est nouveau depuis la 13

### Site — visuel
- **B blanc simple, vraiment sans cadre** : avant, le B du header avait un fond carré et celui du
  hero un carré arrondi + anneau + flou. L'image du logo avait le fond bleu « cuit » dedans.
  Nouveau fichier `logo-b.webp` (B blanc sur fond transparent) utilisé dans le header, le hero,
  le pied de page et l'Invite Event. Les icônes d'app (favicon, écran d'accueil iPhone) gardent
  leur fond bleu, c'est normal pour une icône.
- **Nom dans le header sur mobile** : « BRONKO / MARKET » sur 2 lignes sans le « / » collé.
- **Boutons tactiles 44 px** : le bouton langue, la recherche, le point owner et le logo du header
  étaient trop petits sur iPhone. Corrigés (vérifié iPhone 13 : 0 bouton trop petit).
- **Mouvement réduit** : si l'iPhone a « réduire les animations » activé, les animations s'arrêtent.
- Marqueur de cache passé à `legit14` partout (service worker compris) pour que Safari prenne
  le nouveau design.

### Bot Discord — sécurité / système
- **Invitations `discord.gg` : corrigé.** Le bot repère maintenant aussi les formes camouflées :
  `discord . gg/x`, `discord[.]gg/x`, `discord dot gg/x`, caractères invisibles, `dsc.gg`,
  `invite.gg`, `discordapp.com/invite`, `discord.gg\x`, texte en gras Markdown… Elles sont
  supprimées partout sauf dans le salon désigné (#events / annonces officielles), aussi quand le
  message est **modifié** après coup.
- **Fichiers dangereux** : les liens vers `.exe`, `.zip`, `.rar`, `.apk`, `.sh`, `.js`, `.lnk`,
  etc. sont bloqués même sur les domaines GIF (Tenor, GIPHY, Klipy) et le CDN Discord.
  Les GIF et images/vidéos normales restent permis.
- **Anciens `ephemeral: true` remplacés** : les 311 réponses privées utilisent maintenant
  `MessageFlags.Ephemeral` (plus d'avertissements discord.js). Même comportement pour l'utilisateur.
- **`/sync`** : nouvelle ligne « Attendu vs observé » (rôles, salons + catégories, panels, excès)
  avec un message clair s'il manque des éléments. `/sync` n'efface toujours rien.

## Ce qui n'a PAS été fait dans cette mise à jour (honnêteté)
Le cahier des charges était énorme. Cette passe s'est concentrée sur des correctifs vérifiés.
Je n'ai **pas** refait de zéro : toutes les pages du site, les skeletons/animations au scroll,
l'éditeur visuel, les analytics/graphiques, l'API documentée, le chat IA, etc. Ces parties
existent déjà dans le site mais n'ont pas été redessinées. Les panels/bannières/emojis du bot
n'ont pas été modifiés non plus. À faire dans une prochaine passe, par morceaux.
- Boutique : toujours 0 produit, 0 catégorie publique ; shop Discord « Coming Soon ».
- 2FA owner : disponible mais pas activée tant que tu ne l'actives pas. Code owner : à changer
  toi-même dans Paramètres (jamais dans un chat).
- Durée Invite Event (14 ou 30 jours) : toujours pas choisie.

## Tests (locaux seulement)
- **Bot** : `npm test` complet = 0 échec (AUDIT 8 821, test-legit 162, extrême 195, v1299 254,
  communauté 69, Invite Event 59, mise à jour 31, etc.). 84 commandes, 75 panels validés,
  6 catégories / 29 salons, 28 rôles (+3 notifications), 28 icônes de rôle, 67 emojis,
  traductions EN/FR/ES 260 clés chacune. Nouveaux tests : 11 formes d'invitation camouflées
  détectées, 4 textes normaux non bloqués (0 faux positif), `.exe`/`.zip` bloqués sur
  Tenor/GIPHY, GIF permis, 0 `ephemeral: true` restant.
- **Site** : syntaxe de tous les JS OK ; hash CSP du script d'accueil vérifié ; 0 erreur JS
  (desktop + iPhone) ; audit de mise en page (iPhone SE/13/15 Pro Max, iPad, ordinateur, TV) :
  0 débordement, 0 chevauchement (5 alertes = étiquettes invisibles pour lecteurs d'écran) ;
  boutons tactiles iPhone 13 : 0 trop petit ; champs de saisie ≥ 16 px (pas de zoom iOS) ;
  2FA interface 14/15 (le seul échec = pas de commande à afficher car la base de test était vide).
- **Non testé en vrai** : Safari iPhone, bronkomarket.com, Discord réel.

## Déploiement
**Site (VPS)** — code seulement : 1) sauvegarde complète du dossier du site (avec `data/` et
`.env`) dans un dossier daté ; 2) copie par-dessus : `server.js`, `stock-sync.js`, `package.json`,
`package-lock.json`, `public/`, documents `.md` et `SHA256SUMS.txt` — **jamais** `.env` ni `data/` ;
3) `npm install --omit=dev` ; 4) redémarre le site ; 5) Safari iPhone : accueil (B blanc sans
cadre), `/blog`, connexion owner ; si ancien design, ferme/rouvre Safari ; 6) retour en arrière :
remets la sauvegarde et redémarre (`data/` n'a jamais été touché).

**Bot (Cybrancee)** : 1) télécharge une copie de `data/` et `data/backups/` ; 2) arrête le bot ;
3) envoie les fichiers du zip (il ne contient ni `.env` ni `data/` : garde les tiens) ;
4) démarre, **attends ~1 minute** ; 5) `/sync` et lis la ligne « Attendu vs observé » ;
6) vérifie : un GIF Tenor reste ; `discord . gg/test` est supprimé ; un lien `.zip` est supprimé ;
ticket test ; `/event-invite info` (5/15/30 €) ; 7) retour en arrière : remets l'ancien code.

## Fichiers modifiés depuis la 13
**Site** : `public/logo-b.webp` (nouveau), `public/logo-b.png` (nouveau), `public/refine.css`,
`public/index.html`, `public/app.js`, `public/sw.js`, marqueur `legit14` dans `server.js` et les
fichiers CSS/JS. **Bot** : `src/lib/events.js` (invitations + extensions dangereuses),
`src/lib/setup.js` (rapport attendu/observé), 13 fichiers `src/` + `index.js` (Ephemeral),
`scripts/test-update13.js`, `README.md`. `SHA256SUMS.txt` régénéré dans chaque zip.
