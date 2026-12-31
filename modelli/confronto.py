"""Il modello accanto alla foto, dalla stessa inquadratura e con la stessa scala: foto, modello, modello sopra la foto.
blender -b <animale.blend> -P confronto.py -- <foto> <uscita.png> <scala> <terra> <centro> [specchia]"""
import bpy, sys, math, os, numpy as np
from mathutils import Vector
foto, out, sc_, terra, cx, *altro = sys.argv[sys.argv.index('--')+1:]; k = 1/float(sc_); terra, cx = float(terra), float(cx)
im = bpy.data.images.load(foto); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4).copy()
if altro: a = a[:, ::-1]
s = bpy.context.scene; cam = s.camera; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(w, h)*k; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
cam.location = Vector(((w/2-cx)*k, -5, (terra-h/2)*k)); cam.rotation_euler = (math.pi/2, 0, 0)
s.render.image_settings.file_format = 'PNG'; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.filepath = out; bpy.ops.render.render(write_still=True)
i2 = bpy.data.images.load(out); b = np.empty(w*h*4, np.float32); i2.pixels.foreach_get(b); b = b.reshape(h, w, 4); al = b[..., 3:]
grigio = np.array([.62,.65,.69,1], np.float32); mod = b*al + grigio*(1-al); mod[..., 3] = 1; misto = a*(1-.55*al) + b*.55*al; misto[..., 3] = 1
bordo = (np.abs(np.diff(al[..., 0], axis=0, prepend=0)) + np.abs(np.diff(al[..., 0], axis=1, prepend=0))) > .5; misto[bordo] = (1, 1, 0, 1)
f = np.concatenate([a, mod, misto], 1)[::2, ::2] if w > 1200 else np.concatenate([a, mod, misto], 1); o = bpy.data.images.new('c', f.shape[1], f.shape[0]); o.pixels.foreach_set(f.astype(np.float32).ravel()); o.filepath_raw = out; o.file_format = 'PNG'; o.save()
