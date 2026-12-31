"""Mette in fila i fotogrammi in un filmato. blender -b -P monta.py -- <uscita.mp4> [fps=60] <png, anche con l'asterisco>"""
import bpy, sys, os, glob
out, *png = sys.argv[sys.argv.index('--')+1:]; fps = 24
if png[0].startswith('fps='): fps = int(png.pop(0)[4:])
sc = bpy.context.scene; png = sorted(f for p in png for f in glob.glob(p)); se = sc.sequence_editor_create()
im = bpy.data.images.load(png[0]); w, h = im.size
s = se.strips.new_image('f', png[0], 1, 1)
for p in png[1:]: s.elements.append(os.path.basename(p))
s.frame_final_duration = len(png); sc.frame_start, sc.frame_end = 1, len(png); sc.render.fps = fps
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100; sc.view_settings.view_transform = 'Standard'
r = sc.render.image_settings
if hasattr(r, 'media_type'): r.media_type = 'VIDEO'
r.file_format = 'FFMPEG'; f = sc.render.ffmpeg; f.format, f.codec, f.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'
sc.render.filepath = out; bpy.ops.render.render(animation=True)
