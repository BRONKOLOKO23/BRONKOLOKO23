# BronkoMarket — Mise à jour 15 (site + bot Discord)

> **Rien n'est en ligne.** Tout est testé en local seulement (navigateur automatisé aux tailles
> iPhone SE / 13, iPad, ordinateur, TV). Après déploiement, vérifie sur **Safari iPhone** (site)
> et sur **ton serveur Discord** (bot). S'ajoute aux mises à jour 13 et 14 (voir leurs fichiers).

## Site — vrais bugs trouvés en regardant les écrans, maintenant corrigés
- **Fiche produit (iPhone)** : la barre d'achat était transparente et prenait la moitié de l'écran ;
  le texte et les boutons se **chevauchaient**. Elle est maintenant opaque, compacte
  (quantité, total, « Ajouter au panier », « Acheter maintenant », favori) et reste lisible sur iPhone SE.
- **Dashboard owner → Produits** : l'assistant « Ajouter un produit en moins d'1 minute » était
  **invisible** (3 000 px de vide) à cause de l'animation d'apparition. Visible maintenant.
  La barre d'actions groupées (Montrer / Cacher / Avant / Dupliquer / Supprimer) n'apparaît que
  quand au moins un produit est coché.
- **Boutons secondaires** : un vieux style clair rendait des boutons gris avec texte blanc
  illisible (ex. « OK » du code promo, « Acheter maintenant »). Tous en verre bleu foncé.
- **Catalogue (iPhone)** : le grand panneau de filtres collant (≈ 460 px) recouvrait les produits.
  Barre compacte : recherche, tri + vue grille/liste, filtres.
- **Textes de langue** : la description « Crypto » de la page d'accueil était décalée d'une
  langue dans les 8 langues (le français affichait de l'anglais, l'anglais de l'espagnol, etc.).
- **Boutons tactiles 44 px** partout sur iPhone (favoris, filtres, logo).

## Site — visuel plus aéré
- Sections longues **repliables** (fermées par défaut sur téléphone, ouvertes sur grand écran) :
  Invite Event (Comment participer / Paliers et récompenses / Règles anti-faux comptes),
  « Ce que BronkoMarket prépare », Devises et convertisseur, les textes de politiques.
  La page d'accueil iPhone passe de **14 577 px à environ 9 000 px**.
- Cartes Paiement / Livraison / Suivi / Devises en 2 colonnes compactes sur téléphone.
- Espacement vertical plus généreux entre sections ; **squelettes de chargement** du catalogue.
- Gros B blanc simple, sans cadre (déjà dans la 14).

## Site — système
- **`/api/docs`** : documentation JSON publique de l'API (routes publiques, comptes client,
  `/api/v1` avec clé). Aucune donnée sensible.
- Marqueur de cache **`legit15`** partout (service worker compris).

## Bot Discord
- Inchangé depuis la 14 (invitations camouflées bloquées, `.exe/.zip` bloqués même sur domaines GIF,
  `MessageFlags.Ephemeral`, `/sync` attendu vs observé, récompenses 5/15/30 €). Suite `npm test` : 0 échec.

## Ce qui n'est PAS fait (honnêteté)
- Pas de refonte « page par page » complète de tout le site, ni de nouveaux graphiques d'analytics
  (les analytics et l'export CSV existants restent tels quels).
- Panels, bannières et emojis du bot non retouchés. Aucune vérification en vrai sur Discord.
- Boutique : toujours 0 produit (les produits de test n'existent que dans mes tests, pas dans les zips).
- 2FA owner : disponible, non activée. Code owner à changer toi-même. Durée Invite Event non choisie.

## Tests locaux
- Site : syntaxe JS OK ; hash CSP OK ; 0 erreur JS (desktop + iPhone) ; audit de mise en page
  0 débordement / chevauchement ; 0 bouton < 44 px et 0 champ < 16 px sur iPhone SE et 13 ;
  fiche produit + panier vérifiés sur iPhone SE et 13 ; dashboard 11 onglets sans erreur ;
  2FA API 19/19 et interface 15/15 ; achat crypto test 16/17 (le « raté » est un ancien test
  mal écrit) ; USDT, ETH Arbitrum/Base/Optimism refusés (400).
- Bot : `npm test` complet, 0 échec.

## Déploiement
**Site (VPS), code seulement** : 1) sauvegarde du dossier du site (avec `data/` et `.env`) dans
un dossier daté ; 2) copie par-dessus `server.js`, `stock-sync.js`, `package.json`,
`package-lock.json`, `public/`, les `.md` et `SHA256SUMS.txt` — **jamais** `.env` ni `data/` ;
3) `npm install --omit=dev` ; 4) redémarre le site ; 5) Safari iPhone : accueil, ouvre une
fiche produit, panier, `/blog` (ferme/rouvre Safari si l'ancien design reste) ; 6) retour en
arrière : remets la sauvegarde et redémarre (`data/` n'est jamais touché).

**Bot (Cybrancee)** : 1) copie de `data/` et `data/backups/` sur ton ordi ; 2) arrête le bot ;
3) envoie les fichiers du zip (il n'y a ni `.env` ni `data/`) ; 4) démarre, attends ~1 minute ;
5) `/sync` ; 6) vérifie GIF Tenor (reste), `discord . gg/test` (supprimé), lien `.zip` (supprimé),
ticket test ; 7) retour en arrière : remets l'ancien code.

## Fichiers modifiés depuis la 14
Site : `public/refine.css`, `public/refine.js`, `public/app.js` (textes de langue), `server.js`
(`/api/docs`), marqueur `legit15` dans `index.html`, `sw.js` et les CSS/JS. Bot : aucun
fichier de code (juste les documents). `SHA256SUMS.txt` régénéré.
