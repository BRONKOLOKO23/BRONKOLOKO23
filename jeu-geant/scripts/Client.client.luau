-- Anime le géant de façon fluide, transporte le joueur avec lui, et affiche l'interface.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Commun = ReplicatedStorage:WaitForChild("Commun")
local Reglages = require(Commun:WaitForChild("Reglages"))
local Mouvement = require(Commun:WaitForChild("Mouvement"))
local joueur = Players.LocalPlayer
local geant = workspace:WaitForChild("Geant")

---------------------------------------------------------------- Interface
local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn = "GeantUI", false
gui.Parent = joueur:WaitForChild("PlayerGui")
local function barre(y, couleur, texte)
	local fond = Instance.new("Frame")
	fond.AnchorPoint, fond.Position, fond.Size = Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, y), UDim2.new(0.4, 0, 0, 22)
	fond.BackgroundColor3, fond.BackgroundTransparency = Color3.fromRGB(20, 22, 26), 0.3
	Instance.new("UICorner").Parent = fond
	local plein = Instance.new("Frame")
	plein.Size, plein.BackgroundColor3 = UDim2.fromScale(0, 1), couleur
	Instance.new("UICorner").Parent = plein
	plein.Parent = fond
	local t = Instance.new("TextLabel")
	t.Size, t.BackgroundTransparency, t.Text, t.TextColor3 = UDim2.fromScale(1, 1), 1, texte, Color3.new(1, 1, 1)
	t.Font, t.TextSize, t.ZIndex = Enum.Font.GothamBold, 14, 2
	t.Parent = fond
	fond.Parent = gui
	return fond, plein, t
end
local _, bruitPlein = barre(10, Color3.fromRGB(120, 200, 90), "BRUIT")
local energieFond, energiePlein = barre(38, Color3.fromRGB(90, 170, 255), "ÉNERGIE : gardez G ou le bouton pour vous accrocher")
local _, sacPlein, sacTexte = barre(66, Color3.fromRGB(170, 110, 255), "SAC")
local alerte = Instance.new("TextLabel")
alerte.AnchorPoint, alerte.Position, alerte.Size = Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 100), UDim2.new(0.9, 0, 0, 44)
alerte.BackgroundTransparency, alerte.TextColor3, alerte.TextStrokeTransparency = 1, Color3.fromRGB(255, 225, 130), 0.3
alerte.Font, alerte.TextScaled, alerte.Text = Enum.Font.GothamBlack, true, ""
alerte.Parent = gui

---------------------------------------------------------------- Commandes
local veutAccrocher, discret, energie = false, false, 100
ContextActionService:BindAction("Accrocher", function(_, etat)
	veutAccrocher = etat == Enum.UserInputState.Begin
	return Enum.ContextActionResult.Sink
end, true, Enum.KeyCode.G, Enum.KeyCode.ButtonL2)
ContextActionService:SetTitle("Accrocher", "S'accrocher")
ContextActionService:SetPosition("Accrocher", UDim2.new(0.2, 0, 0.15, 0))
ContextActionService:BindAction("Discret", function(_, etat)
	if etat == Enum.UserInputState.Begin then discret = not discret end
	return Enum.ContextActionResult.Sink
end, true, Enum.KeyCode.C, Enum.KeyCode.ButtonL3)
ContextActionService:SetTitle("Discret", "Discret")
ContextActionService:SetPosition("Discret", UDim2.new(0.2, 0, 0.5, 0))

---------------------------------------------------------------- Pièces du géant (position de repos)
local repos, liste, positions = {}, {}, {}
local function ajouter(p)
	if p:IsA("BasePart") and not repos[p] and p:GetAttribute("Morceau") then
		repos[p] = p.CFrame
		table.insert(liste, p)
	end
end
for _, p in geant:GetDescendants() do ajouter(p) end
geant.DescendantAdded:Connect(ajouter)
geant.DescendantRemoving:Connect(function(p)
	if repos[p] then
		repos[p] = nil
		table.remove(liste, table.find(liste, p))
	end
end)

local rayon = RaycastParams.new()
rayon.FilterType = Enum.RaycastFilterType.Include
rayon.FilterDescendantsInstances = { geant }

local avant, agitation = nil, 0
RunService.PreSimulation:Connect(function(dt)
	local maintenant = workspace:GetServerTimeNow()
	local phase = geant:GetAttribute("Phase") or "Dort"
	local t = math.max(0, maintenant - (geant:GetAttribute("Debut") or maintenant))
	local bruit = geant:GetAttribute("Bruit") or 0
	local cible = if phase == "Dort" then math.clamp((bruit - Reglages.BRUIT_AGITE) / (100 - Reglages.BRUIT_AGITE), 0, 1) else 0
	agitation += (cible - agitation) * math.min(1, dt * 2)
	local pose = Mouvement.pose(phase, t, maintenant, agitation)

	local perso = joueur.Character
	local racine = perso and perso:FindFirstChild("HumanoidRootPart")
	local humain = perso and perso:FindFirstChildOfClass("Humanoid")

	-- Sur quel morceau est le joueur ? (testé avant de bouger le géant)
	local touche = racine and workspace:Raycast(racine.Position, Vector3.new(0, -14, 0), rayon)

	for i, p in liste do
		positions[i] = pose[p:GetAttribute("Morceau")] * repos[p]
	end
	for i = #positions, #liste + 1, -1 do positions[i] = nil end
	workspace:BulkMoveTo(liste, positions, Enum.BulkMoveMode.FireCFrameChanged)

	local danger = phase == "Reveil"
	local accroche = veutAccrocher and danger and energie > 0
	energie = math.clamp(energie + dt * (if accroche then -Reglages.ENERGIE_PERTE else Reglages.ENERGIE_GAIN), 0, 100)
	if energie <= 0 then veutAccrocher = false end -- il faut rappuyer

	if racine and humain and humain.Health > 0 then
		humain.WalkSpeed = if accroche then 0 elseif discret then Reglages.VITESSE_DOUCE else Reglages.VITESSE
		if touche and avant then
			local m = touche.Instance:GetAttribute("Morceau")
			local deplacement = pose[m] * avant[m]:Inverse()
			local position = deplacement * racine.Position
			if danger and not accroche then -- on glisse vers le bas de la pente
				local haut = pose[m].UpVector
				position += Vector3.new(haut.X, 0, haut.Z) * Reglages.GLISSE * dt
			end
			racine.CFrame = racine.CFrame.Rotation + position
		end
		local force = if danger then 0.25 elseif phase == "Alerte" then 0.4 else agitation * 0.12
		humain.CameraOffset = Vector3.new(math.noise(maintenant * 9, 0) * force, math.noise(0, maintenant * 9) * force, 0)
	end
	avant = pose

	-- Interface
	bruitPlein.Size = UDim2.fromScale(math.clamp(bruit / 100, 0, 1), 1)
	bruitPlein.BackgroundColor3 = Color3.fromRGB(120, 200, 90):Lerp(Color3.fromRGB(235, 60, 45), math.clamp(bruit / 100, 0, 1))
	energieFond.Visible = danger or phase == "Alerte"
	energiePlein.Size = UDim2.fromScale(energie / 100, 1)
	local sac = joueur:GetAttribute("Sac") or 0
	sacPlein.Size = UDim2.fromScale(sac / Reglages.SAC_MAX, 1)
	sacTexte.Text = `SAC {sac} / {Reglages.SAC_MAX}` .. (if sac >= Reglages.SAC_MAX then " (plein : allez à une tente)" else "")
	alerte.Text = if phase == "Alerte" then `IL SE RÉVEILLE DANS {math.max(0, math.ceil(Reglages.DUREE.Alerte - t))} !`
		elseif danger then "ACCROCHEZ-VOUS !"
		elseif phase == "Rendort" then "Il se rendort..."
		elseif bruit > Reglages.BRUIT_AGITE then "Chut ! Il bouge..."
		else ""
end)
