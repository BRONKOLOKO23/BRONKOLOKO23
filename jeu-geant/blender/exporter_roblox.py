"""Version jeu : maillages allégés + textures cuites (couleur, relief). Usage : python exporter_roblox.py scene.blend dossier image.png Donnees.luau"""
import bpy, sys, os
from mathutils import Vector
src, out, shot, luau = sys.argv[1:5]; bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene; D = bpy.data
sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.render.bake.margin = 8; os.makedirs(out+'/textures', exist_ok=True)
for m in D.materials:   # la couleur seule : ni métal ni transparence pendant la cuisson
    for n in m.node_tree.nodes if m.node_tree else []:
        if n.type == 'BSDF_PRINCIPLED': n.inputs['Metallic'].default_value = 0; n.inputs['Transmission Weight'].default_value = 0
for o in D.objects: o.hide_render = True      # cuisson rapide : seul le modèle concerné est chargé
def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def make(o, tris, size, name=None, scale=.1, joint=None):
    name = name or o.name; low = o.copy(); low.data = o.data.copy(); sc.collection.objects.link(low); low.location = o.location; o.name = name+'_HD'; low.name = low.data.name = name
    big = name.startswith('Geant'); low.hide_render = False; o.hide_render = not big; active(low); low.data.calc_loop_triangles(); n = len(low.data.loop_triangles)
    if n > tris: m = low.modifiers.new('d', 'DECIMATE'); m.ratio = tris/n; bpy.ops.object.modifier_apply(modifier='d')
    while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    mat = D.materials.new(name); mat.use_nodes = True; T = mat.node_tree; b = next(q for q in T.nodes if q.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .85
    if big: low.data.materials.clear(); low.data.materials.append(mat)
    ims = {}
    for kind in ('couleur', 'relief'):
        im = D.images.new(f'{name}_{kind}', size, size, is_data=kind == 'relief'); ims[kind] = im
        for m in low.data.materials:
            if m.name == 'Geant_tmp': continue
            t = m.node_tree.nodes.get('BAKE') or m.node_tree.nodes.new('ShaderNodeTexImage'); t.name = 'BAKE'; t.image = im; m.node_tree.nodes.active = t
        active(low)
        if big: o.select_set(True)
        kw = dict(type='DIFFUSE', pass_filter={'COLOR'}) if kind == 'couleur' else dict(type='NORMAL')
        bpy.ops.object.bake(use_selected_to_active=big, cage_extrusion=.25 if big else 0, **kw)
        im.filepath_raw = f'{out}/textures/{name}_{kind}.png'; im.file_format = 'PNG'; im.save()
    if (x := T.nodes.get('BAKE')): T.nodes.remove(x)
    if not big:
        for m in low.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
        low.data.materials.clear(); low.data.materials.append(mat); low.data.polygons.foreach_set('material_index', [0]*len(low.data.polygons))
    c = T.nodes.new('ShaderNodeTexImage'); c.image = ims['couleur']; T.links.new(c.outputs[0], b.inputs['Base Color'])
    r = T.nodes.new('ShaderNodeTexImage'); r.image = ims['relief']; nm = T.nodes.new('ShaderNodeNormalMap'); T.links.new(r.outputs[0], nm.inputs['Color']); T.links.new(nm.outputs[0], b.inputs['Normal'])
    if joint: sc.cursor.location = joint; active(low); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    o.hide_render = low.hide_render = True
    low.data.calc_loop_triangles(); print('JEU', name, len(low.data.loop_triangles), 'tris', [round(d*scale*100) for d in low.dimensions], 'studs', flush=True); return low
def export(objs, name, k):
    bpy.ops.object.select_all(action='DESELECT'); keep = [o.location.copy() for o in objs]
    if len(objs) == 1: objs[0].location = (0, 0, 0); objs[0].rotation_euler = (0, 0, 0)
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.fbx(filepath=f'{out}/{name}.fbx', use_selection=True, global_scale=k, path_mode='COPY', embed_textures=True, add_leaf_bones=False, bake_space_transform=True, bake_anim=False, object_types={'MESH'})
    for o, l in zip(objs, keep): o.location = l
spec = dict(Geant_Torse=(12000, 2048, (0, 0, 0)), Geant_Tete=(12000, 2048, (10.5, 0, 3.4)), Geant_Bras_G=(6000, 1024, (6.5, 7.2, 3.4)), Geant_Bras_D=(6000, 1024, (6.5, -7.2, 3.4)),
            Geant_Jambe_G=(4500, 1024, (-8.5, 3.4, 2.8)), Geant_Jambe_D=(4500, 1024, (-8.5, -3.4, 2.8)), Geant_Corne_G=(1800, 512, (10.5, 0, 3.4)), Geant_Corne_D=(1800, 512, (10.5, 0, 3.4)))
highs = [D.objects[n] for n in spec]
giant = [make(D.objects[n], t, z, None, .2, j) for n, (t, z, j) in spec.items()]; export(giant, 'geant', .2)
lows = {}
for n, t, z, final in (('Cristal_Bleu', 1500, 512, 'Cristal_Bleu'), ('Cristal_Violet', 1500, 512, 'Cristal_Violet'), ('Tente', 3000, 512, 'Tente'), ('Pioche', 1500, 512, 'Pioche'), ('Arbre_Jeu', 5000, 512, 'Sapin'), ('Rocher', 700, 512, 'Rocher')):
    o = D.objects[n]; old = o.data; l = make(o, t, z, final); export([l], final.lower(), .1); lows[old] = l.data
# --- Donnees.luau : tailles, articulations et position de chaque objet (1 unité = 20 studs ; X, Y haut, Z)
from mathutils.bvhtree import BVHTree
import math
K = 20; V3 = lambda v: 'Vector3.new(%.2f, %.2f, %.2f)' % (v[0]*K, v[2]*K, -v[1]*K); SZ = lambda v: 'Vector3.new(%.2f, %.2f, %.2f)' % (v[0]*K, v[2]*K, v[1]*K)
def box(me):
    c = [v.co for v in me.vertices]; a = Vector([min(q[i] for q in c) for i in range(3)]); b = Vector([max(q[i] for q in c) for i in range(3)]); return (a+b)/2, b-a
piece = lambda n: 'Tete' if ('Tete' in n or 'Corne' in n) else n.replace('Geant_', '').replace('_HD', '')
L = ['-- Généré par blender/exporter_roblox.py : ne pas modifier à la main.', 'return {', '\tArticulations = {']
for n, j in dict(Tete=(10.5, 0, 3.4), Bras_G=(6.5, 7.2, 3.4), Bras_D=(6.5, -7.2, 3.4), Jambe_G=(-8.5, 3.4, 2.8), Jambe_D=(-8.5, -3.4, 2.8)).items(): L.append(f'\t\t{n} = {V3(j)},')
L += ['\t},', '\tMorceaux = {']
for o in giant: c, d = box(o.data); L.append(f'\t\t{{ nom = "{o.name}", morceau = "{piece(o.name)}", taille = {SZ(d)}, centre = {V3(o.location+c)} }},')
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); trees = [(piece(o.name), BVHTree.FromObject(o, dg)) for o in highs[:6]]
off = {o.name: o.location.copy() for o in highs}
def hit(x, y): return max([((h[0].z), n) for n, t in trees if (h := t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1))))[0]], default=(0, None))
final = {}
for k, v in lows.items():
    if isinstance(k, bpy.types.Mesh): final[k] = v
final[D.objects['Arbre'].data] = D.objects['Sapin'].data
L += ['\t},', '\tObjets = {']; n_far = 0
for o in D.objects:
    if o.type != 'MESH' or o.data not in final or o.location.z > 300: continue
    me = final[o.data]; name = me.name.split('.')[0]; k = o.scale.x; z, m = hit(o.location.x, o.location.y); r_ = math.hypot(o.location.x, o.location.y); p = o.location.copy()
    if not m or p.z < z-1:      # objet de la vallée : posé sur le terrain plat de Roblox
        m = None; p.z = -.05
        if r_ > 95 or n_far > 260: continue
        n_far += 1
    c, d = box(me); L.append(f'\t\t{{ nom = "{name}", taille = {SZ(d*k)}, pos = {V3(p)}, angle = {o.rotation_euler.z:.3f}, decalage = {V3(c*k)}' + (f', morceau = "{m}"' if m else '') + ' },')
L += ['\t},', f'\tDepart = {V3((0, 0, hit(0, 0)[0]))},', '}']
open(sys.argv[4], 'w').write('\n'.join(L)+'\n'); print('DONNEES', len(L))
# aperçu fidèle de la version jeu : modèles allégés, sans les brins d'herbe
pine = D.objects['Arbre'].data; lows[pine] = D.objects['Sapin'].data
for o in list(D.objects):
    o.hide_render = False
    if o in highs or o.name.startswith('Herbe_support'): o.hide_render = True
    if o.name.startswith('Touffe'): o.hide_render = True
    if o.type == 'MESH' and o.data in lows: o.data = lows[o.data]
sc.cycles.samples = 64; sc.render.resolution_x, sc.render.resolution_y = 1600, 900; c = sc.camera
a, b = Vector((47, -29, 17)), Vector((4.5, -.5, 3.2)); c.location = a; c.rotation_euler = (b-a).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 40
sc.render.filepath = shot; bpy.ops.render.render(write_still=True)
