-- Tous les réglages du jeu. Changez les nombres ici, rien d'autre à toucher.
return {
	JOUEURS_MAX = 10, -- à régler aussi dans Creator Hub (Server size)

	-- Bruit (0 à 100). À 100, le géant se réveille.
	BRUIT_AGITE = 55, -- le géant commence à bouger
	BRUIT_BAISSE = 1.6, -- baisse par seconde
	BRUIT_COURSE = 0.35, -- par seconde et par joueur qui court
	BRUIT_MINER_FORT = 9,
	BRUIT_MINER_DOUX = 2,

	-- Cristaux
	VALEUR = { Bleu = 1, Violet = 5 },
	BONUS_BRUIT_VIOLET = 1.8, -- près des oreilles : plus de bruit
	REPOUSSE = 25, -- secondes
	SAC_MAX = 25,

	-- Durée des phases (secondes)
	DUREE = { Alerte = 5, Reveil = 22, Rendort = 5 },

	-- Mouvements
	RESPIRATION_STUDS = 1.6,
	RESPIRATION_SECONDES = 5,
	SOULEVEMENT = 25, -- studs
	BASCULE = 18, -- degrés
	GLISSE = 80, -- vitesse de glisse quand on ne s'accroche pas

	-- S'accrocher
	ENERGIE_PERTE = 14, -- par seconde
	ENERGIE_GAIN = 10,

	VITESSE = 16,
	VITESSE_DOUCE = 8,
	HAUTEUR_CHUTE = 45, -- plus bas que ça = tombé du géant
}
