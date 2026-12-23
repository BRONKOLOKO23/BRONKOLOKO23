-- Calcule la pose du géant à un instant donné. Le serveur et tous les joueurs
-- utilisent la même formule et la même horloge : tout le monde voit le même géant.
local Reglages = require(script.Parent.Reglages)
local Donnees = require(script.Parent.Donnees)

local Mouvement = {}

local function doux(x)
	x = math.clamp(x, 0, 1)
	return x * x * (3 - 2 * x)
end

local function autour(point, rotation)
	return CFrame.new(point) * rotation * CFrame.new(-point)
end

-- Renvoie, pour chaque morceau, le déplacement à appliquer à sa position de repos.
function Mouvement.pose(phase, t, maintenant, agitation)
	local rad = math.rad
	local souffle = math.sin(maintenant * 2 * math.pi / Reglages.RESPIRATION_SECONDES)
	local reveil, tremble = 0, agitation

	if phase == "Alerte" then
		tremble = 1 + doux(t / Reglages.DUREE.Alerte)
	elseif phase == "Reveil" then
		reveil = doux(t / 3)
		tremble = 2 * (1 - reveil)
	elseif phase == "Rendort" then
		reveil = 1 - doux(t / Reglages.DUREE.Rendort)
	end

	-- À l'endormissement on garde la même vague de bascule, qui s'éteint doucement.
	local tv = if phase == "Rendort" then t + Reglages.DUREE.Reveil else t
	local vague = math.sin(tv * 2 * math.pi / 8)
	local vague2 = math.sin(tv * 2 * math.pi / 5.3)
	local secousse = tremble * (math.sin(maintenant * 7.3) * 0.35 + math.sin(maintenant * 11.9) * 0.2)

	local torse = CFrame.new(0, souffle * Reglages.RESPIRATION_STUDS * (1 - reveil) + reveil * Reglages.SOULEVEMENT + secousse, 0)
		* CFrame.Angles(rad(reveil * Reglages.BASCULE * vague + secousse * 0.6), 0, rad(reveil * (3 + 4 * vague2)))

	local J = Donnees.Articulations
	local tete = torse
		* autour(J.Tete, CFrame.Angles(
			rad(tremble * 2 * math.sin(maintenant * 1.7)),
			rad(reveil * 16 * vague2 + tremble * 3 * math.sin(maintenant * 1.1)),
			rad(reveil * 12 + souffle * 0.6)
		))
	-- Bras et jambes compensent la bascule : ils poussent sur le sol.
	local function membre(j, cote, force)
		return torse * autour(j, CFrame.Angles(
			rad(-reveil * Reglages.BASCULE * vague * 0.6),
			rad(cote * tremble * 1.5 * math.sin(maintenant * 1.3 + cote)),
			rad(-reveil * force)
		))
	end
	return {
		Torse = torse,
		Tete = tete,
		Bras_G = membre(J.Bras_G, 1, 7),
		Bras_D = membre(J.Bras_D, -1, 7),
		Jambe_G = membre(J.Jambe_G, 1, -6),
		Jambe_D = membre(J.Jambe_D, -1, -6),
	}
end

return Mouvement
