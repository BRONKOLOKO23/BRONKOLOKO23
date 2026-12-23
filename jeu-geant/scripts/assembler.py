"""Assemble les scripts dans un fichier Roblox Studio prêt à ouvrir. Usage : python assembler.py"""
import os
from xml.sax.saxutils import escape
D = os.path.dirname(os.path.abspath(__file__)); n = 0
def item(cls, name, inner='', props=''):
    global n; n += 1
    return f'<Item class="{cls}" referent="R{n}"><Properties><string name="Name">{name}</string>{props}</Properties>{inner}</Item>'
def script(cls, name, f):
    src = open(os.path.join(D, f), encoding='utf8').read(); assert ']]>' not in src
    return item(cls, name, '', f'<ProtectedString name="Source"><![CDATA[{src}]]></ProtectedString>')
mods = ''.join(script('ModuleScript', m, m+'.luau') for m in ('Reglages', 'Donnees', 'Mouvement'))
place = '<roblox version="4">' + item('Workspace', 'Workspace', '', '<bool name="StreamingEnabled">false</bool>') \
    + item('ReplicatedStorage', 'ReplicatedStorage', item('Folder', 'Commun', mods)) \
    + item('ServerScriptService', 'ServerScriptService', script('Script', 'Serveur', 'Serveur.server.luau')) \
    + item('ServerStorage', 'ServerStorage', item('Folder', 'Modeles')) \
    + item('StarterPlayer', 'StarterPlayer', item('StarterPlayerScripts', 'StarterPlayerScripts', script('LocalScript', 'Client', 'Client.client.luau'))) + '</roblox>'
open(os.path.join(D, '..', 'NeReveillePasLeGeant.rbxlx'), 'w', encoding='utf8').write(place)
