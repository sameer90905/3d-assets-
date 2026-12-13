import bpy
import bmesh
import json
import math
import os
import time
from mathutils import Vector

CFG_PATH = r"D:\ANANDARA_ENGINE\high-poly-pipeline\pipeline_config.json"
with open(CFG_PATH, "r", encoding="utf-8") as f:
    CFG = json.load(f)

OUT_DIR = CFG["output_dir"]
TEX_DIR = os.path.join(OUT_DIR, "textures")
QA_DIR = os.path.join(OUT_DIR, "qa")
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

prof = CFG["profiles"][CFG["profile"]]
t_start = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=CFG["input_glb"])

target_name = CFG["target_component"]
src_obj = bpy.data.objects.get(target_name)
if not src_obj:
    raise RuntimeError(f"Component '{target_name}' not found in {CFG['input_glb']}")

# Keep only the target component
for obj in list(bpy.data.objects):
    if obj != src_obj:
        bpy.data.objects.remove(obj, do_unlink=True)

def mesh_stats(obj):
    verts = len(obj.data.vertices)
    faces = len(obj.data.polygons)
    tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    return {"vertices": verts, "faces": faces, "triangles": tris}

src_stats = mesh_stats(src_obj)
print("SRC_STATS:", src_stats)

# 1. Create High-Poly Working Copy
hp_obj = src_obj.copy()
hp_obj.data = src_obj.data.copy()
hp_obj.name = "char001_torso_highpoly"
bpy.context.scene.collection.objects.link(hp_obj)
bpy.context.view_layer.objects.active = hp_obj
hp_obj.select_set(True)
src_obj.select_set(False)

# Voxel remesh + Smooth + Multires
hp_obj.data.remesh_voxel_size = prof["voxel_size"]
bpy.ops.object.voxel_remesh()

sm = hp_obj.modifiers.new("Smooth", "SMOOTH")
sm.factor = 0.5
sm.iterations = 3
bpy.ops.object.modifier_apply(modifier=sm.name)

if prof["multires_levels"] > 0:
    mr = hp_obj.modifiers.new("Multires", "MULTIRES")
    for _ in range(prof["multires_levels"]):
        bpy.ops.object.multires_subdivide(modifier=mr.name, mode="CATMULL_CLARK")
    bpy.ops.object.modifier_apply(modifier=mr.name)

# Subtle anatomical landmark enhancement (pectoral / clavicle / linea alba relief)
bm = bmesh.new()
bm.from_mesh(hp_obj.data)
bm.verts.ensure_lookup_table()
for v in bm.verts:
    x, y, z = v.co.x, v.co.y, v.co.z
    # Pectoral volume (y < 0 is front in Blender glTF import, z in 1.28..1.40)
    if y < -0.04 and 1.27 < z < 1.41 and 0.015 < abs(x) < 0.14:
        pec = math.sin(min(1.0, (z - 1.27) / 0.14) * math.pi) * math.sin(min(1.0, (abs(x) - 0.015) / 0.125) * math.pi)
        v.co += v.normal * (0.008 * pec)
    # Abdominal centerline & rectus subtle definition (z in 0.98..1.25)
    elif y < -0.05 and 0.98 < z < 1.25 and abs(x) < 0.08:
        ab = math.sin(min(1.0, (z - 0.98) / 0.27) * math.pi) * math.cos((abs(x) / 0.08) * math.pi * 0.5)
        groove = -0.003 if abs(x) < 0.01 else 0.004 * ab
        v.co += v.normal * groove
bm.normal_update()
bm.to_mesh(hp_obj.data)
bm.free()

for p in hp_obj.data.polygons:
    p.use_smooth = True

hp_stats = mesh_stats(hp_obj)
print("HP_STATS:", hp_stats)

# Export High-Poly GLB
bpy.ops.object.select_all(action="DESELECT")
hp_obj.select_set(True)
hp_glb = os.path.join(OUT_DIR, "char001_torso_highpoly.glb")
bpy.ops.export_scene.gltf(filepath=hp_glb, use_selection=True, export_format="GLB")

# 2. Retopology via QuadriFlow + Shrinkwrap
lod0_obj = hp_obj.copy()
lod0_obj.data = hp_obj.data.copy()
lod0_obj.name = "char001_torso_lod0"
bpy.context.scene.collection.objects.link(lod0_obj)
bpy.context.view_layer.objects.active = lod0_obj
bpy.ops.object.select_all(action="DESELECT")
lod0_obj.select_set(True)

bpy.ops.object.quadriflow_remesh(
    target_faces=prof["retopo_quads"],
    use_mesh_symmetry=True,
    use_preserve_sharp=False,
    use_preserve_boundary=True,
    smooth_normals=True,
)

sw = lod0_obj.modifiers.new("Shrinkwrap", "SHRINKWRAP")
sw.target = hp_obj
sw.wrap_method = "NEAREST_SURFACEPOINT"
bpy.ops.object.modifier_apply(modifier=sw.name)

for p in lod0_obj.data.polygons:
    p.use_smooth = True

lod0_stats = mesh_stats(lod0_obj)
print("LOD0_RETOPO_STATS:", lod0_stats)

# Measure surface deviation (LOD0 verts -> HP BVH)
from mathutils.bvhtree import BVHTree
depsgraph = bpy.context.evaluated_depsgraph_get()
bvh_hp = BVHTree.FromObject(hp_obj, depsgraph)
devs = []
for v in lod0_obj.data.vertices:
    _, _, _, dist = bvh_hp.find_nearest(v.co)
    devs.append(dist)
max_dev_mm = max(devs) * 1000.0
mean_dev_mm = (sum(devs) / len(devs)) * 1000.0
print(f"SURFACE_DEVIATION_MM: mean={mean_dev_mm:.4f}, max={max_dev_mm:.4f}")

# 3. UV Unwrapping & Validation
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(45.0), island_margin=0.01)
bpy.ops.object.mode_set(mode="OBJECT")

uv_layer = lod0_obj.data.uv_layers.active.data
min_u = min(d.uv.x for d in uv_layer)
max_u = max(d.uv.x for d in uv_layer)
min_v = min(d.uv.y for d in uv_layer)
max_v = max(d.uv.y for d in uv_layer)

# Save UV layout PNG headlessly (no GPU offscreen context needed)
uv_layout_path = os.path.join(OUT_DIR, "char001_torso_uv_layout.png")
uv_img_size = 1024
uv_buf = [0.08, 0.09, 0.11, 1.0] * (uv_img_size * uv_img_size)
def draw_uv_line(x0, y0, x1, y1):
    steps = max(1, int(max(abs(x1 - x0), abs(y1 - y0))))
    for s in range(steps + 1):
        t = s / steps
        px = min(uv_img_size - 1, max(0, int(x0 + (x1 - x0) * t)))
        py = min(uv_img_size - 1, max(0, int(y0 + (y1 - y0) * t)))
        idx = (py * uv_img_size + px) * 4
        uv_buf[idx] = 0.25
        uv_buf[idx + 1] = 0.75
        uv_buf[idx + 2] = 0.95
for poly in lod0_obj.data.polygons:
    l_indices = poly.loop_indices
    for k in range(len(l_indices)):
        a = uv_layer[l_indices[k]].uv
        b = uv_layer[l_indices[(k + 1) % len(l_indices)]].uv
        draw_uv_line(a.x * (uv_img_size - 1), a.y * (uv_img_size - 1), b.x * (uv_img_size - 1), b.y * (uv_img_size - 1))
uv_img = bpy.data.images.new("UVLayout", width=uv_img_size, height=uv_img_size, alpha=False)
uv_img.pixels.foreach_set(uv_buf)
uv_img.filepath_raw = uv_layout_path
uv_img.file_format = "PNG"
uv_img.save()
bpy.data.images.remove(uv_img)

# 4. Cycles PBR Texture Baking
tex_size = prof["texture_size"]
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = prof["bake_samples"]

# Ensure clean material on lod0_obj
lod0_obj.data.materials.clear()
mat = bpy.data.materials.new("Anandara_Skin_PBR")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.72, 0.52, 0.40, 1.0)
bsdf.inputs["Roughness"].default_value = 0.55
bsdf.inputs["Metallic"].default_value = 0.0
lod0_obj.data.materials.append(mat)

# Ensure HP has matching material for diffuse/roughness bake
hp_obj.data.materials.clear()
hp_mat = mat.copy()
hp_mat.name = "Anandara_Skin_HP"
hp_obj.data.materials.append(hp_mat)

def bake_map(name, bake_type, colorspace="Non-Color", selected_to_active=False):
    img = bpy.data.images.new(name, width=tex_size, height=tex_size, alpha=False)
    img.colorspace_settings.name = colorspace
    tex_node = nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    nodes.active = tex_node

    bpy.ops.object.select_all(action="DESELECT")
    if selected_to_active:
        hp_obj.select_set(True)
    lod0_obj.select_set(True)
    bpy.context.view_layer.objects.active = lod0_obj

    scene.render.bake.use_selected_to_active = selected_to_active
    scene.render.bake.cage_extrusion = 0.02
    scene.render.bake.margin = 8
    if bake_type == "DIFFUSE":
        scene.render.bake.use_pass_direct = False
        scene.render.bake.use_pass_indirect = False
        scene.render.bake.use_pass_color = True
    bpy.ops.object.bake(type=bake_type)
    out_path = os.path.join(TEX_DIR, f"{name}.png")
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    nodes.remove(tex_node)
    return img, out_path

img_normal, p_normal = bake_map("torso_normal", "NORMAL", "Non-Color", selected_to_active=True)
img_ao, p_ao = bake_map("torso_ao", "AO", "Non-Color", selected_to_active=True)
img_color, p_color = bake_map("torso_basecolor", "DIFFUSE", "sRGB", selected_to_active=True)
img_rough, p_rough = bake_map("torso_roughness", "ROUGHNESS", "Non-Color", selected_to_active=False)

# Wire baked textures into Principled BSDF for glTF 2.0 export
t_col = nodes.new("ShaderNodeTexImage")
t_col.image = img_color
links.new(t_col.outputs["Color"], bsdf.inputs["Base Color"])

t_rgh = nodes.new("ShaderNodeTexImage")
t_rgh.image = img_rough
links.new(t_rgh.outputs["Color"], bsdf.inputs["Roughness"])

t_nrm = nodes.new("ShaderNodeTexImage")
t_nrm.image = img_normal
nrm_node = nodes.new("ShaderNodeNormalMap")
links.new(t_nrm.outputs["Color"], nrm_node.inputs["Color"])
links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

# Export LOD0 GLB
bpy.ops.object.select_all(action="DESELECT")
lod0_obj.select_set(True)
lod0_glb = os.path.join(OUT_DIR, "char001_torso_lod0.glb")
bpy.ops.export_scene.gltf(filepath=lod0_glb, use_selection=True, export_format="GLB")

# 5. Generate LOD1, LOD2, LOD3
lod_results = {"lod0": lod0_stats}
base_tris = lod0_stats["triangles"]
for lod_name in ["lod1", "lod2", "lod3"]:
    target_tris = CFG["lods"][lod_name]
    ratio = min(1.0, max(0.05, target_tris / max(1, base_tris)))
    lod_copy = lod0_obj.copy()
    lod_copy.data = lod0_obj.data.copy()
    lod_copy.name = f"char001_torso_{lod_name}"
    bpy.context.scene.collection.objects.link(lod_copy)
    bpy.context.view_layer.objects.active = lod_copy
    bpy.ops.object.select_all(action="DESELECT")
    lod_copy.select_set(True)
    dec = lod_copy.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=dec.name)
    lod_results[lod_name] = mesh_stats(lod_copy)
    out_glb = os.path.join(OUT_DIR, f"char001_torso_{lod_name}.glb")
    bpy.ops.export_scene.gltf(filepath=out_glb, use_selection=True, export_format="GLB")
    bpy.data.objects.remove(lod_copy, do_unlink=True)

# 6. QA Renders (Front, Back, Persp, Wireframe) on LOD0
cam_data = bpy.data.cameras.new("QACam")
cam_obj = bpy.data.objects.new("QACam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

scene.render.engine = "BLENDER_WORKBENCH"
scene.render.resolution_x = 800
scene.render.resolution_y = 800
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "MATERIAL"

hp_obj.hide_render = True
src_obj.hide_render = True

def render_view(fname, pos, wire=False):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector((0.0, 0.0, 1.24)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    lod0_obj.show_wire = wire
    scene.render.filepath = os.path.join(QA_DIR, fname)
    bpy.ops.render.render(write_still=True)

render_view("front.png", (0.0, -1.25, 1.24))
render_view("back.png", (0.0, 1.25, 1.24))
render_view("persp.png", (0.85, -1.0, 1.45))
render_view("wireframe.png", (0.85, -1.0, 1.45), wire=True)

hp_obj.hide_render = False
src_obj.hide_render = False

blend_path = os.path.join(OUT_DIR, "char001_torso_highpoly.blend")
bpy.ops.wm.save_as_mainfile(filepath=blend_path)

elapsed = time.time() - t_start
summary = {
    "profile": CFG["profile"],
    "elapsed_sec": round(elapsed, 2),
    "source": src_stats,
    "highpoly": hp_stats,
    "lods": lod_results,
    "surface_deviation_mm": {"mean": round(mean_dev_mm, 4), "max": round(max_dev_mm, 4)},
    "uv_bounds": {"u": [round(min_u, 4), round(max_u, 4)], "v": [round(min_v, 4), round(max_v, 4)]},
    "textures": [p_normal, p_ao, p_color, p_rough],
}
with open(os.path.join(OUT_DIR, "pipeline_metrics.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)
print("HP_001_DONE:", json.dumps(summary))
