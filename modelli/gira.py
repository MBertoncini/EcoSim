"""Disegna fotogrammi di una scena salvata. blender -b <scena.blend> -P gira.py -- <prefisso> <larghezza> <altezza> <fotogrammi: 1,5,9 oppure 1-80> """
import bpy, sys
p, w, h, q = sys.argv[sys.argv.index('--')+1:]; sc = bpy.context.scene
sc.render.resolution_x, sc.render.resolution_y = int(w), int(h); sc.render.image_settings.file_format = 'PNG'
fr = range(int(q.split('-')[0]), int(q.split('-')[1])+1) if '-' in q else [int(x) for x in q.split(',')]
for f in fr: sc.frame_set(f); sc.render.filepath = f'{p}{f:04d}.png'; bpy.ops.render.render(write_still=True)
