import bpy
import bmesh
import json
import math
import os
import time
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT_DIR = r"D:\ANANDARA_ENGINE\high-poly-pipeline"
SUB_DIR = os.path.join(OUT_DIR, "hp001_1")
TEX_DIR = os.path.join(SUB_DIR, "textures")
QA_DIR = os.path.join(SUB_DIR, "qa")
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

t_start = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT_DIR, "char001_torso_highpoly.blend"))

src_obj = bpy.data.objects.get("torso_neck")
if not src_obj:
    raise RuntimeError("Original 'torso_neck' not found in char001_torso_highpoly.blend")

# Remove old HP-001 working meshes in memory so only source + HP-001.1 exist in new blend
for o in list(bpy.data.objects):
    if o != src_obj:
        bpy.data.objects.remove(o, do_unlink=True)

src_obj.hide_render = False
src_obj.hide_viewport = False

def mesh_stats(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    nm_edges = sum(1 for e in bm.edges if not e.is_manifold)
    nm_verts = sum(1 for v in bm.verts if not v.is_manifold)
    bm.free()
    verts = len(obj.data.vertices)
    faces = len(obj.data.polygons)
    tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    return {"vertices": verts, "faces": faces, "triangles": tris, "non_manifold_edges": nm_edges, "non_manifold_verts": nm_verts}

# 1. Create Smooth High-Poly Copy
hp_obj = src_obj.copy()
hp_obj.data = src_obj.data.copy()
hp_obj.name = "char001_torso_hp001_1_highpoly"
bpy.context.scene.collection.objects.link(hp_obj)
bpy.context.view_layer.objects.active = hp_obj
bpy.ops.object.select_all(action="DESELECT")
hp_obj.select_set(True)

hp_obj.data.remesh_voxel_size = 0.0045
bpy.ops.object.voxel_remesh()

sm = hp_obj.modifiers.new("Smooth", "SMOOTH")
sm.factor = 0.5
sm.iterations = 5
bpy.ops.object.modifier_apply(modifier=sm.name)

mr = hp_obj.modifiers.new("Multires", "MULTIRES")
bpy.ops.object.multires_subdivide(modifier=mr.name, mode="CATMULL_CLARK")
bpy.ops.object.modifier_apply(modifier=mr.name)

# Smooth C-infinity Gaussian anatomical form (no sharp step functions)
bm = bmesh.new()
bm.from_mesh(hp_obj.data)
bm.verts.ensure_lookup_table()
for v in bm.verts:
    x, y, z = v.co.x, v.co.y, v.co.z
    disp = 0.0
    if y < -0.02:
        front_w = math.exp(-((y + 0.10) / 0.07) ** 2)
        # Pectorals (smooth Gaussian)
        pec_z = math.exp(-((z - 1.345) / 0.055) ** 2)
        pec_x = math.exp(-((abs(x) - 0.072) / 0.048) ** 2)
        disp += 0.0065 * front_w * pec_z * pec_x
        # Subtle clavicle shelf
        clav_z = math.exp(-((z - 1.445) / 0.022) ** 2)
        clav_x = math.exp(-((abs(x) - 0.065) / 0.055) ** 2)
        disp += 0.0022 * front_w * clav_z * clav_x
        # Smooth abdominal & linea alba (Gaussian transition, zero abrupt groove)
        ab_z = math.exp(-((z - 1.13) / 0.11) ** 2)
        linea = math.exp(-(x / 0.018) ** 2)
        rectus = math.exp(-((abs(x) - 0.042) / 0.026) ** 2)
        disp += front_w * ab_z * (0.0028 * rectus - 0.0016 * linea)
    elif y > 0.02:
        back_w = math.exp(-((y - 0.10) / 0.07) ** 2)
        # Upper back / latissimus + smooth spine valley
        lat_z = math.exp(-((z - 1.31) / 0.09) ** 2)
        lat_x = math.exp(-((abs(x) - 0.085) / 0.055) ** 2)
        spine_x = math.exp(-(x / 0.022) ** 2) * math.exp(-((z - 1.24) / 0.18) ** 2)
        disp += back_w * (0.0045 * lat_z * lat_x - 0.0020 * spine_x)
    v.co += v.normal * disp
bm.normal_update()
bm.to_mesh(hp_obj.data)
bm.free()

for p in hp_obj.data.polygons:
    p.use_smooth = True

hp_stats = mesh_stats(hp_obj)
print("HP001_1_HIGHPOLY_STATS:", hp_stats)

# 2. QuadriFlow Retopology + Shrinkwrap
lod0_obj = hp_obj.copy()
lod0_obj.data = hp_obj.data.copy()
lod0_obj.name = "char001_torso_hp001_1"
bpy.context.scene.collection.objects.link(lod0_obj)
bpy.context.view_layer.objects.active = lod0_obj
bpy.ops.object.select_all(action="DESELECT")
lod0_obj.select_set(True)

bpy.ops.object.quadriflow_remesh(
    target_faces=17500,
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
print("HP001_1_LOD0_STATS:", lod0_stats)

# Measure genuine surface deviation (face centers -> HP BVH)
depsgraph = bpy.context.evaluated_depsgraph_get()
bvh_hp = BVHTree.FromObject(hp_obj, depsgraph)
face_devs = []
for p in lod0_obj.data.polygons:
    _, _, _, dist = bvh_hp.find_nearest(p.center)
    face_devs.append(dist)
mean_dev_mm = (sum(face_devs) / len(face_devs)) * 1000.0
max_dev_mm = max(face_devs) * 1000.0
print(f"FACE_CENTER_DEVIATION_MM: mean={mean_dev_mm:.4f}, max={max_dev_mm:.4f}")

# 3. UV Unwrapping
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(45.0), island_margin=0.01)
bpy.ops.object.mode_set(mode="OBJECT")

# 4. Cycles 2048x2048 Baking
tex_size = 2048
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 32

lod0_obj.data.materials.clear()
mat = bpy.data.materials.new("Anandara_Torso_HP001_1_PBR")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.76, 0.57, 0.45, 1.0)
bsdf.inputs["Roughness"].default_value = 0.52
bsdf.inputs["Metallic"].default_value = 0.0
lod0_obj.data.materials.append(mat)

hp_obj.data.materials.clear()
hp_mat = mat.copy()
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

# Export main HP001.1 GLB + LOD0-LOD3
bpy.ops.object.select_all(action="DESELECT")
lod0_obj.select_set(True)
main_glb = os.path.join(OUT_DIR, "char001_torso_hp001_1.glb")
bpy.ops.export_scene.gltf(filepath=main_glb, use_selection=True, export_format="GLB")
bpy.ops.export_scene.gltf(filepath=os.path.join(SUB_DIR, "char001_torso_lod0.glb"), use_selection=True, export_format="GLB")

lod_stats = {"lod0": lod0_stats}
for lname, t_tris in [("lod1", 18000), ("lod2", 9000), ("lod3", 4000)]:
    lc = lod0_obj.copy()
    lc.data = lod0_obj.data.copy()
    scene.collection.objects.link(lc)
    bpy.context.view_layer.objects.active = lc
    bpy.ops.object.select_all(action="DESELECT")
    lc.select_set(True)
    dec = lc.modifiers.new("Decimate", "DECIMATE")
    dec.ratio = t_tris / max(1, lod0_stats["triangles"])
    bpy.ops.object.modifier_apply(modifier=dec.name)
    lod_stats[lname] = mesh_stats(lc)
    bpy.ops.export_scene.gltf(filepath=os.path.join(SUB_DIR, f"char001_torso_{lname}.glb"), use_selection=True, export_format="GLB")
    bpy.data.objects.remove(lc, do_unlink=True)

# 5. Visual QA Renders (Cycles shaded with baked PBR + True Wireframe via Wireframe Modifier)
cam_data = bpy.data.cameras.new("QACam")
cam_obj = bpy.data.objects.new("QACam", cam_data)
scene.collection.objects.link(cam_obj)
scene.camera = cam_obj

sun_data = bpy.data.lights.new("QASun", type="SUN")
sun_data.energy = 3.0
sun_obj = bpy.data.objects.new("QASun", sun_data)
sun_obj.rotation_euler = (math.radians(45), 0, math.radians(35))
scene.collection.objects.link(sun_obj)

fill_data = bpy.data.lights.new("QAFill", type="AREA")
fill_data.energy = 40.0
fill_obj = bpy.data.objects.new("QAFill", fill_data)
fill_obj.location = (-1.2, -1.2, 1.4)
fill_obj.rotation_euler = (math.radians(60), 0, math.radians(-45))
scene.collection.objects.link(fill_obj)

world = bpy.data.worlds.new("QAWorld")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.12, 0.13, 0.15, 1.0)
scene.world = world

scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.render.resolution_x = 800
scene.render.resolution_y = 800

hp_obj.hide_render = True
src_obj.hide_render = True

def aim_render(fname, pos, target):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(QA_DIR, fname)
    bpy.ops.render.render(write_still=True)

aim_render("front.png", (0.0, -1.25, 1.24), (0.0, 0.0, 1.24))
aim_render("back.png", (0.0, 1.25, 1.24), (0.0, 0.0, 1.24))
aim_render("left.png", (-1.25, 0.0, 1.24), (0.0, 0.0, 1.24))
aim_render("right.png", (1.25, 0.0, 1.24), (0.0, 0.0, 1.24))
aim_render("three_quarter.png", (0.85, -1.0, 1.40), (0.0, 0.0, 1.24))
aim_render("closeup_pectoral.png", (0.0, -0.62, 1.35), (0.0, -0.05, 1.35))
aim_render("closeup_abdomen.png", (0.0, -0.62, 1.12), (0.0, -0.05, 1.12))
aim_render("closeup_back.png", (0.0, 0.72, 1.28), (0.0, 0.05, 1.28))

# True Wireframe Render using Wireframe Modifier overlay on a temporary clone
wire_obj = lod0_obj.copy()
wire_obj.data = lod0_obj.data.copy()
scene.collection.objects.link(wire_obj)
wf = wire_obj.modifiers.new("Wire", "WIREFRAME")
wf.thickness = 0.0008
wf.use_replace = True
wmat = bpy.data.materials.new("WireMat")
wmat.use_nodes = True
wmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.06, 0.08, 1.0)
wire_obj.data.materials.clear()
wire_obj.data.materials.append(wmat)
aim_render("wireframe.png", (0.85, -1.0, 1.40), (0.0, 0.0, 1.24))
bpy.data.objects.remove(wire_obj, do_unlink=True)

hp_obj.hide_render = False
src_obj.hide_render = False

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT_DIR, "char001_torso_hp001_1.blend"))

elapsed = round(time.time() - t_start, 2)
metrics = {
    "elapsed_sec": elapsed,
    "highpoly": hp_stats,
    "lods": lod_stats,
    "face_center_deviation_mm": {"mean": round(mean_dev_mm, 4), "max": round(max_dev_mm, 4)},
}
with open(os.path.join(SUB_DIR, "metrics.json"), "w", encoding="utf-8") as f:
    json.dump(metrics, f, indent=2)
print("HP001_1_DONE:", json.dumps(metrics))
