"""Usage : python rendre.py scene.blend dossier echantillons pourcentage [vues...]"""
import bpy, sys
from mathutils import Vector
f, out, n, pc = sys.argv[1:5]; bpy.ops.wm.open_mainfile(filepath=f); sc = bpy.context.scene
sc.cycles.samples = int(n); sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1600, 900, int(pc)
sc.render.use_persistent_data = True; sc.cycles.max_bounces = 6
V = {'1_geant': ((47, -29, 17), (4.5, -.5, 3.2), 40), '2_visage': ((37, -10, 5.5), (15.5, 0, 5.2), 48), '3_dos': ((-7.5, -7.5, 9.6), (4, .6, 5.6), 30),
     '4_accessoires': ((0, -15, 503.2), (0, 0, 501.4), 32)}
for k in sys.argv[5:] or V:
    a, b, l = V[k]; c = sc.camera; c.location = a; c.rotation_euler = (Vector(b)-Vector(a)).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = l
    sc.render.filepath = f'{out}/{k}.png'; bpy.ops.render.render(write_still=True)
