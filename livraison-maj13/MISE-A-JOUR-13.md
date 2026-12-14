# BronkoMarket — Mise à jour 13 (site + bot Discord)

> **Important :** rien de tout ça n'est encore en ligne. Tout a été testé ici, sur une copie
> locale avec des données de test (supprimées des zips). Il faut déployer puis vérifier en vrai
> (Safari iPhone pour le site, ton serveur Discord pour le bot).

---

## 1. Ce qui a changé (en mots simples)

### Site web — ce que tu vas VOIR
- **En-tête sur iPhone** : le nom « BronkoMarket » passait sous les boutons. Il tient maintenant
  sur 2 lignes propres. Sur les tout petits écrans (moins de 360 px), seul le **B** reste.
  Le B n'est ni étiré ni entouré d'un carré arrondi.
- **Messages (toasts) sur téléphone** : ils sortaient à moitié de l'écran à gauche. Maintenant
  ils restent bien centrés.
- **Tableau de bord owner** : les cartes « actions rapides » étaient écrasées (40 px de large)
  sur tous les écrans. Elles ont retrouvé leur vraie taille.
- **Tableaux sur téléphone** (commandes, clients…) : chaque ligne devient une petite carte
  avec le nom de la colonne devant chaque valeur, au lieu d'un tableau illisible.
- **Onglets du tableau de bord** : l'onglet actif se recentre tout seul, et un dégradé montre
  qu'il y a d'autres onglets à faire glisser.
- **Pages /blog, /p/…, /page/…** ouvertes directement (lien partagé) : elles s'affichaient
  **sans aucun style** (page blanche/brute). Corrigé : elles ont maintenant le vrai design.
- Contour bleu visible quand on navigue au clavier (accessibilité).

### Site web — ce qui a changé DANS LE SYSTÈME
- **Nouveau : double authentification (2FA) pour l'owner** (optionnelle, tu l'actives toi-même
  dans Paramètres → carte « Vérification en 2 étapes (2FA) ») :
  - compatible Google Authenticator, Authy, 1Password, l'app Mots de passe d'iPhone… ;
  - bouton qui ouvre directement l'app sur iPhone + clé à copier à la main ;
  - **8 codes de secours** (à usage unique) à télécharger en .txt ;
  - à la connexion : code owner, puis code à 6 chiffres (iPhone le propose tout seul) ;
  - un code déjà utilisé ne marche pas une 2e fois ; les erreurs comptent dans l'anti-force-brute.
  - **Si tu perds ton téléphone ET tes codes de secours** : sur le VPS, redémarre le site une fois
    avec la variable `OWNER_2FA_RESET=1`, puis redémarre-le sans. La 2FA est désactivée et
    c'est noté dans l'activité.
- **Modèles de politiques** (CGV, remboursement, confidentialité) : bouton « Insérer un modèle à relire »
  dans les politiques. Ce sont des **modèles à relire**, avec des [crochets] à remplir —
  pas un avis juridique. Rien n'est publié tant que tu ne cliques pas « Sauvegarder les politiques ».
- **Compte client** : la connexion avec l'en-tête « Bearer » renvoyait une erreur 401. Corrigé.
- **Bug caché** : sur les pages blog, une erreur JavaScript arrêtait l'affichage (panier,
  pied de page…). Chaque partie est maintenant isolée : si une partie plante, le reste s'affiche.
- **Sécurité (CSP)** : le petit script de démarrage de la page était bloqué par la politique de
  sécurité. Il est maintenant autorisé par empreinte exacte (rien d'autre n'est ouvert).
  Un avertissement du navigateur (« bluetooth ») a été retiré.
- **Invite Event** : le grand prix par défaut devient « Crédit boutique 20 € + rôle Invite
  Legend », seulement si le Top 1 a au moins 50 invitations valides (sinon reporté). Les anciens
  textes par défaut sont migrés ; un texte que tu as modifié n'est jamais écrasé.
- **Cache** : marqueur passé de `legit12` à `legit13` partout (y compris le service worker),
  pour que les téléphones prennent la nouvelle version.

### Bot Discord
- **GIF** : quand quelqu'un envoyait un GIF avec le bouton GIF de Discord (lien Tenor), le bot
  le supprimait comme « pub », donnait un avertissement, et **timeout au 3e GIF**. Corrigé :
  Tenor, GIPHY, Klipy et les images/vidéos de Discord sont permis. Les fichiers .exe/.zip,
  les invitations vers d'autres serveurs, la pub et les faux liens (`site.com@pirate`) restent bloqués.
- **Démarrage** : plus d'avertissement « ready is deprecated » dans la console Cybrancee.
- **Invite Event** : récompenses par défaut alignées sur le site — 50 = crédit 5 € + -20 %,
  100 = crédit 15 € + VIP, 200 = crédit 30 €. Migration automatique des anciens textes par
  défaut (25 €/50 €) ; tes textes personnalisés sont gardés. Le reste de l'Invite Event
  (paliers 10/25/50/100/200, règles de validité, Top 1 ≥ 50) est **inchangé** et toujours
  **pas lancé**.
- README du bot mis à jour + nouveau test automatique.

### Ce qui n'est PAS encore en ligne / reste ouvert
- Rien n'est déployé : ni le site, ni le bot.
- La boutique a toujours **0 produit, 0 catégorie publique** ; le shop Discord reste « Coming Soon ».
- Carte/PayPal toujours « bientôt ».
- **Changement du code owner** : à faire toi-même dans Paramètres (jamais dans un chat).
  La 2FA existe maintenant mais n'est **pas activée** tant que tu ne l'actives pas.
- Durée de l'Invite Event (30 ou 14 jours) : toujours pas choisie.
- Bot : ~300 réponses utilisent encore l'ancienne option `ephemeral: true` (simple
  avertissement discord.js, ça fonctionne). Non changé volontairement, pour ne pas risquer de
  casser des réponses ; à faire plus tard.

---

## 2. Rapport de tests (local seulement)

### Site — écrans vérifiés (navigateur Chromium automatisé)
iPhone SE (375 et 320 px), iPhone 13 (390), iPhone 15 Pro Max (430), iPad (820/768),
ordinateur 1440 px, TV 1920 px.

| Test | Résultat |
|---|---|
| Pages /, /blog, /blog/article, /invite-event, /p/produit, /page/terms ouvertes directement | style chargé, 0 erreur JS |
| Audit de mise en page (débordements, éléments coupés) sur les 6 tailles | 0 vrai problème (5 « alertes » = étiquettes invisibles pour lecteurs d'écran, normal) |
| En-tête iPhone (nom vs boutons) | plus de chevauchement |
| Toasts sur iPhone 13 | entièrement à l'écran |
| Tableau de bord : 11 onglets, ordinateur + iPhone | 0 erreur JS |
| 2FA (API) : vecteur officiel RFC 6238, activation, connexion, rejeu refusé, code de secours à usage unique, désactivation | 19/19 |
| 2FA (interface iPhone 13) : de l'activation à la désactivation | 15/15 |
| 2FA survit au redémarrage ; `OWNER_2FA_RESET=1` fonctionne | OK |
| Achat crypto complet (BTC test) : panier → coupon 10 % → commande → compte client → facture → vue owner | 16/17* |
| Réseaux interdits : USDT, USDT Ethereum, ETH Arbitrum/Base/Optimism | tous refusés (400) |
| Tests rapides API | 14/16* |
| Panier, paiement, recherche commande, support : tiroirs sur iPhone SE/13 | OK |
| Modèles de politiques : insertion + sauvegarde | OK |
| Limiteur de requêtes (anti-abus) | se déclenche bien |

\* Les « échecs » sont des réponses de sécurité attendues : coupon inconnu refusé, livraison
bloquée tant que le paiement n'est pas confirmé, et un ancien test qui envoyait un mauvais nom
de champ (USDT vérifié à part : refusé).

### Bot — tests automatiques (`npm test`, tout vert)
- **84 commandes** slash, aucune description > 100 caractères.
- **75 panneaux** validés contre les limites Discord : 0 erreur.
- **6 catégories, 29 salons** (WELCOME 5, COMMUNITY 8, SHOP 3, SUPPORT 2, STAFF 2, LOGS 9).
- **28 rôles** + 3 rôles de notification ; **28 icônes de rôle** (test : 28/28 posées, échecs
  signalés honnêtement).
- **67 emojis** (test : erreur claire si l'upload échoue, jamais « 0/67 » silencieux).
- Formulaires (recrutement 15 questions, ouverture de ticket) : 0 erreur.
- Traductions EN/FR/ES : 260 clés chacune, 0 manquante.
- Flux ticket complet ouvrir → réclamer → fermer → noter, deux utilisateurs en même temps : OK.
- Suites : audit, reset, tickets, ventes, boutique, panneaux, 122 BronkoMarket, 25 inscription,
  93 icônes, 29 v120, 254 v1299, 195 extrême, 69 communauté, 59 Invite Event, 162 légitime,
  12 mise à jour 13 — **0 échec**.

**Pas vérifié en vrai :** aucun test n'a tourné sur ton vrai serveur Discord ni sur
bronkomarket.com. Ça se fait après le déploiement (étapes ci-dessous).

---

## 3. Déploiement

### Site (VPS) — on remplace le code seulement
1. **Sauvegarde** sur le VPS, dans le dossier du site :
   copie tout le dossier du site (avec `data/` et `.env`) vers un dossier daté,
   ex. `bronkomarket-backup-2026-12-14`. **Ne supprime pas ce dossier.**
2. Décompresse le nouveau zip **ailleurs**, puis copie par-dessus le site **uniquement** :
   `server.js`, `stock-sync.js`, `package.json`, `package-lock.json`, `public/` (tout le dossier),
   `CLAUDE-CODE-INSTRUCTIONS.md`, `SHA256SUMS.txt`, `MISE-A-JOUR-13.md`.
   **Ne touche pas** à `.env` ni à `data/` (produits, commandes, clients, réglages restent).
3. `npm install --omit=dev` (rien de nouveau, mais sans risque).
4. Redémarre le site comme d'habitude (ex. `pm2 restart …` ou ton service habituel).
5. Vérifie sur iPhone (Safari) : accueil, `/blog`, connexion owner, Paramètres → carte 2FA.
   Si une vieille version s'affiche, ferme/rouvre Safari (le cache `legit13` se met à jour).
6. **Retour en arrière** si problème : remets les fichiers de l'étape 1 et redémarre.
   `data/` n'ayant jamais été touché, rien n'est perdu.
7. (Optionnel) Active la 2FA owner dans Paramètres et garde les codes de secours en lieu sûr.

### Bot (Cybrancee)
1. Dans le gestionnaire de fichiers Cybrancee, **télécharge une copie** de `data/` (et de
   `data/backups/`) sur ton ordi. **Garde ton `.env` tel quel.**
2. Arrête le bot.
3. Envoie les fichiers du nouveau zip **sauf** qu'il n'y a ni `.env` ni `data/` dedans : ne
   supprime pas les tiens. (Remplace : `index.js`, `src/`, `scripts/`, `package.json`,
   `package-lock.json`, `README.md`, `SHA256SUMS.txt`, `MISE-A-JOUR-13.md`, et le reste si tu veux.)
4. Démarre le bot, **attends ~1 minute**.
5. Sur Discord, lance **`/sync`**.
6. Vérifie en vrai : envoie un GIF avec le bouton GIF (il doit rester), un lien pub (il doit
   partir), ouvre un ticket test, regarde `/event-invite info` (récompenses 5/15/30 €).
7. **Retour en arrière** : remets l'ancien code ; `data/` et `.env` n'ont pas bougé.

---

## 4. Fichiers modifiés

**Site** (`bronkomarket-website/`)
- `server.js` — 2FA owner, correctif CSP/liens directs, Bearer client, grand prix Invite Event, legit13
- `public/app.js` — affichage protégé sur le blog, grand prix Invite Event, legit13
- `public/index.html` — ajoute refine.css/refine.js, legit13
- `public/sw.js` — cache legit13 + nouveaux fichiers
- `public/refine.css` — **nouveau** (en-tête iPhone, toasts, cartes, tableaux mobile, 2FA)
- `public/refine.js` — **nouveau** (2FA, tableaux mobile, onglets, modèles de politiques)
- `public/airy.css`, `airy.js`, `croche.css`, `mobile.css`, `sellauth.css`, `sellauth.js` — marqueur legit13 seulement
- `SHA256SUMS.txt` — régénéré ; `MISE-A-JOUR-13.md` — nouveau (ce document)

**Bot** (`bronkomarket-discord-bot/`)
- `index.js` — Events.ClientReady
- `src/lib/events.js` — GIF/CDN Discord permis, faux liens bloqués
- `src/lib/inviteEvent.js` — récompenses 5/15/30 € + migration
- `src/commands/inviteEvent.js` — textes d'aide des options
- `scripts/test-invite-event.js`, `scripts/test-legit.js` — tests mis à jour
- `scripts/test-update13.js` — **nouveau** test ; `package.json` — l'ajoute à `npm test`
- `package-lock.json` — numéro de version aligné sur package.json (aucune dépendance changée)
- `README.md` — section « Mise à jour 13 » + récompenses corrigées
- `SHA256SUMS.txt` — régénéré ; `MISE-A-JOUR-13.md` — nouveau (ce document)

Exclus des zips : `.env`, `data/` (sauf `data/.gitkeep` du site), `node_modules/`, sauvegardes,
données de test. Aucun token ni secret dedans.
