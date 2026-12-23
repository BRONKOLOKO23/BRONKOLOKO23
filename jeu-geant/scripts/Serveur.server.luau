-- Construit la carte, gère le bruit, les phases du géant, les cristaux et les pièces.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local Lighting = game:GetService("Lighting")

local Commun = ReplicatedStorage:WaitForChild("Commun")
local Reglages = require(Commun.Reglages)
local Donnees = require(Commun.Donnees)
local Mouvement = require(Commun.Mouvement)

---------------------------------------------------------------- Carte
local monde = Instance.new("Model")
monde.Name = "Geant"
monde.ModelStreamingMode = Enum.ModelStreamingMode.Persistent

local manquants = {}
local function trouver(nom)
	local dossier = ServerStorage:FindFirstChild("Modeles")
	for _, d in dossier and dossier:GetDescendants() or {} do
		if d:IsA("MeshPart") and d.Name:lower():find(nom:lower(), 1, true) == 1 then
			return d
		end
	end
	manquants[nom] = true
	return nil
end

local COULEURS = {
	Cristal_Bleu = Color3.fromRGB(70, 190, 255), Cristal_Violet = Color3.fromRGB(175, 90, 255),
	Tente = Color3.fromRGB(190, 160, 115), Sapin = Color3.fromRGB(40, 80, 40),
}
local originaux = {}
local function creer(nom, taille, cf, morceau)
	if originaux[nom] == nil then
		originaux[nom] = trouver(nom) or false
	end
	local p
	if originaux[nom] then
		p = originaux[nom]:Clone()
	else -- modèle pas encore importé : un bloc simple prend sa place
		p = Instance.new("Part")
		p.Color = COULEURS[nom] or Color3.fromRGB(120, 115, 105)
		p.Material = Enum.Material.Slate
	end
	p.Name = nom
	p.Anchored = true
	p.Size = taille
	p.CFrame = cf
	p:SetAttribute("Morceau", morceau)
	p.Parent = monde
	return p
end

for _, m in Donnees.Morceaux do
	creer(m.nom, m.taille, CFrame.new(m.centre), m.morceau)
end

local cristaux, tentes = {}, {}
for _, o in Donnees.Objets do
	local p = creer(o.nom, o.taille, CFrame.new(o.pos) * CFrame.Angles(0, o.angle, 0) * CFrame.new(o.decalage), o.morceau)
	if o.nom == "Sapin" then
		p.CanCollide = false
	elseif o.nom == "Tente" then
		table.insert(tentes, p)
	elseif o.nom:find("Cristal") then
		table.insert(cristaux, p)
		if originaux[o.nom] then
			local l = Instance.new("PointLight")
			l.Color, l.Range, l.Brightness = COULEURS[o.nom], 18, 1.2
			l.Parent = p
		else
			p.Material = Enum.Material.Neon
		end
	end
end

local depart = Instance.new("SpawnLocation")
depart.Name = "Depart"
depart.Size = Vector3.new(12, 1, 12)
depart.Position = Donnees.Depart
depart.Anchored, depart.CanCollide, depart.Transparency, depart.Neutral = true, false, 1, true
depart:SetAttribute("Morceau", "Torse")
depart.Parent = monde
monde.Parent = workspace

for nom in manquants do
	warn("[Géant] Modèle pas encore importé : " .. nom .. " (un bloc simple est utilisé). Mettez-le dans ServerStorage > Modeles.")
end

-- Vallée autour du géant
workspace.Terrain:FillBlock(CFrame.new(0, -20, 0), Vector3.new(2000, 40, 2000), Enum.Material.Grass)
local hasard = Random.new(4)
for i = 1, 26 do
	local a = i / 26 * 2 * math.pi
	local d = hasard:NextNumber(800, 950)
	workspace.Terrain:FillBall(Vector3.new(math.cos(a) * d, -70, math.sin(a) * d), hasard:NextNumber(150, 230), Enum.Material.Grass)
end
Lighting.ClockTime = 16.8
Lighting.Brightness = 2.5
local air = Instance.new("Atmosphere")
air.Density, air.Haze, air.Color = 0.3, 1.6, Color3.fromRGB(205, 200, 190)
air.Parent = Lighting

---------------------------------------------------------------- État partagé (attributs = visibles par tous)
local phase, debut, bruit = "Dort", workspace:GetServerTimeNow(), 0
local function changerPhase(p)
	phase, debut = p, workspace:GetServerTimeNow()
	monde:SetAttribute("Debut", debut)
	monde:SetAttribute("Phase", p)
	for _, c in cristaux do
		for _, d in c:GetChildren() do
			if d:IsA("ProximityPrompt") then
				d.Enabled = p == "Dort" and not c:GetAttribute("Vide")
			end
		end
	end
end

local function faireBruit(n)
	if phase == "Dort" then
		-- à plusieurs, chacun compte un peu moins : jouable de 1 à 10 joueurs
		bruit = math.clamp(bruit + n / math.sqrt(math.max(1, #Players:GetPlayers())), 0, 100)
	end
end

---------------------------------------------------------------- Cristaux et dépôt
local function pieces(j)
	local s = j:FindFirstChild("leaderstats")
	return s and s:FindFirstChild("Pièces")
end

for _, c in cristaux do
	local sorte = if c.Name == "Cristal_Violet" then "Violet" else "Bleu"
	local function prompt(texte, touche, duree, son, y)
		local pp = Instance.new("ProximityPrompt")
		pp.ActionText, pp.ObjectText = texte, "Cristal " .. sorte:lower()
		pp.KeyboardKeyCode, pp.HoldDuration = touche, duree
		pp.MaxActivationDistance, pp.RequiresLineOfSight = 14, false
		pp.Exclusivity = Enum.ProximityPromptExclusivity.OnePerButton -- les deux choix s'affichent ensemble
		pp.UIOffset = Vector2.new(0, y)
		pp.Parent = c
		pp.Triggered:Connect(function(j)
			if phase ~= "Dort" or c:GetAttribute("Vide") then return end
			local sac = j:GetAttribute("Sac") or 0
			if sac >= Reglages.SAC_MAX then return end
			c:SetAttribute("Vide", true)
			j:SetAttribute("Sac", math.min(Reglages.SAC_MAX, sac + Reglages.VALEUR[sorte]))
			faireBruit(son * (if sorte == "Violet" then Reglages.BONUS_BRUIT_VIOLET else 1))
			local function visible(v)
				c.Transparency = if v then 0 else 1
				c.CanCollide = v
				for _, d in c:GetChildren() do
					if d:IsA("ProximityPrompt") then d.Enabled = v and phase == "Dort" end
					if d:IsA("PointLight") then d.Enabled = v end
				end
			end
			visible(false)
			task.delay(Reglages.REPOUSSE, function()
				c:SetAttribute("Vide", nil)
				visible(true)
			end)
		end)
	end
	prompt("Miner fort (bruyant)", Enum.KeyCode.E, 0.4, Reglages.BRUIT_MINER_FORT, 0)
	prompt("Miner doucement", Enum.KeyCode.F, 2.5, Reglages.BRUIT_MINER_DOUX, 75)
end
for _, t in tentes do
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText, pp.ObjectText, pp.HoldDuration = "Déposer le butin", "Tente", 0.5
	pp.MaxActivationDistance, pp.RequiresLineOfSight = 16, false
	pp.Parent = t
	pp.Triggered:Connect(function(j)
		local p = pieces(j)
		if p then
			p.Value += j:GetAttribute("Sac") or 0
			j:SetAttribute("Sac", 0)
		end
	end)
end

---------------------------------------------------------------- Joueurs
local function surLeDos(personnage)
	local t = workspace:GetServerTimeNow()
	local cf = Mouvement.pose(phase, t - debut, t, 0).Torse
	local ecart = Vector3.new(math.random(-12, 12), 7, math.random(-12, 12))
	personnage:PivotTo(CFrame.new(cf * (Donnees.Depart + ecart)))
end

local function arrivee(j)
	local s = Instance.new("Folder")
	s.Name = "leaderstats"
	local v = Instance.new("IntValue")
	v.Name = "Pièces"
	v.Parent = s
	s.Parent = j
	j:SetAttribute("Sac", 0)
	j.CharacterAdded:Connect(function(p)
		j:SetAttribute("Sac", 0)
		p:WaitForChild("HumanoidRootPart")
		task.wait(0.1)
		surLeDos(p)
	end)
end
Players.PlayerAdded:Connect(arrivee)
for _, j in Players:GetPlayers() do task.spawn(arrivee, j) end

---------------------------------------------------------------- Boucle principale
changerPhase("Dort")
while true do
	local dt = task.wait(0.2)
	for _, j in Players:GetPlayers() do
		local p = j.Character
		local r = p and p:FindFirstChild("HumanoidRootPart")
		if r then
			local v = r.AssemblyLinearVelocity
			if Vector3.new(v.X, 0, v.Z).Magnitude > 12 then
				faireBruit(Reglages.BRUIT_COURSE * dt)
			end
			if r.Position.Y < Reglages.HAUTEUR_CHUTE then
				if phase == "Reveil" then j:SetAttribute("Sac", 0) end -- butin perdu !
				surLeDos(p)
			end
		end
	end
	local t = workspace:GetServerTimeNow() - debut
	if phase == "Dort" then
		if bruit >= 100 then
			changerPhase("Alerte")
		else
			bruit = math.max(0, bruit - Reglages.BRUIT_BAISSE * dt)
		end
	elseif t >= Reglages.DUREE[phase] then
		if phase == "Alerte" then
			changerPhase("Reveil")
		elseif phase == "Reveil" then
			changerPhase("Rendort")
		else
			bruit = 0
			changerPhase("Dort")
		end
	end
	monde:SetAttribute("Bruit", math.floor(bruit * 10) / 10)
end
