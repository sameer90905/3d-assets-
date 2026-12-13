import bpy
import bmesh
import math
import os
import time
from mathutils import Vector

INPUT_GLB = r"D:\ANANDARA_ENGINE\golem_sculta_base.glb"
OUT_BLEND = r"D:\ANANDARA_ENGINE\golem_highpoly.blend"
OUT_HP_GLB = r"D:\ANANDARA_ENGINE\golem_highpoly.glb"
OUT_LOD0_GLB = r"D:\ANANDARA_ENGINE\golem_lod0.glb"
TEX_DIR = r"D:\ANANDARA_ENGINE\high-poly-pipeline\golem_textures"
QA_DIR = r"D:\ANANDARA_ENGINE\high-poly-pipeline\golem_qa"

os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

def count_mesh_stats(obj):
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    nm_e = sum(1 for e in bm.edges if not e.is_manifold)
    nm_v = sum(1 for v in bm.verts if not v.is_manifold)
    bm.free()
    verts = len(me.vertices)
    faces = len(me.polygons)
    tris = sum(max(1, len(p.vertices) - 2) for p in me.polygons)
    return verts, faces, tris, nm_e, nm_v

def assembly_bounds(objs):
    mins = Vector((1e18, 1e18, 1e18))
    maxs = Vector((-1e18, -1e18, -1e18))
    for obj in objs:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    return mins, maxs

def print_stage_counts(label, objs):
    print(f"\n=== {label} ===")
    tot_v = tot_f = tot_t = tot_nme = tot_nmv = 0
    for obj in sorted(objs, key=lambda o: o.name):
        v, f, t, nme, nmv = count_mesh_stats(obj)
        tot_v += v
        tot_f += f
        tot_t += t
        tot_nme += nme
        tot_nmv += nmv
        print(f"  {obj.name:<18s} | verts={v:>8d} faces={f:>8d} tris={t:>8d} | NM_e={nme} NM_v={nmv}")
    print(f"  TOTAL ({len(objs):>2d} meshes) | verts={tot_v:>8d} faces={tot_f:>8d} tris={tot_t:>8d} | NM_e={tot_nme} NM_v={tot_nmv}")
    return tot_v, tot_f, tot_t, tot_nme, tot_nmv

def build_basalt_material(name="GolemBasaltPBR", height=2.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Metallic"].default_value = 0.03
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    geom = nt.nodes.new("ShaderNodeNewGeometry")

    # Macro slate tonal variation
    noise_macro = nt.nodes.new("ShaderNodeTexNoise")
    noise_macro.inputs["Scale"].default_value = 5.5 / max(height, 0.01) * 2.0
    noise_macro.inputs["Detail"].default_value = 10.0
    noise_macro.inputs["Roughness"].default_value = 0.68
    nt.links.new(geom.outputs["Position"], noise_macro.inputs["Vector"])

    # Dark charcoal slate rock color ramp (matches reference mid-dark stone values in linear space)
    base_ramp = nt.nodes.new("ShaderNodeValToRGB")
    base_ramp.color_ramp.elements[0].position = 0.25
    base_ramp.color_ramp.elements[0].color = (0.028, 0.030, 0.034, 1.0)
    base_ramp.color_ramp.elements[1].position = 0.82
    base_ramp.color_ramp.elements[1].color = (0.082, 0.087, 0.095, 1.0)
    nt.links.new(noise_macro.outputs["Fac"], base_ramp.inputs["Fac"])

    # Geometry Pointiness highlights along sharp chiseled edges
    pt_ramp = nt.nodes.new("ShaderNodeValToRGB")
    pt_ramp.color_ramp.elements[0].position = 0.495
    pt_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    pt_ramp.color_ramp.elements[1].position = 0.565
    pt_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(geom.outputs["Pointiness"], pt_ramp.inputs["Fac"])

    mix_edge = nt.nodes.new("ShaderNodeMix")
    mix_edge.data_type = 'RGBA'
    mix_edge.blend_type = 'MIX'
    mix_edge.inputs["B"].default_value = (0.24, 0.25, 0.27, 1.0)
    nt.links.new(pt_ramp.outputs["Color"], mix_edge.inputs["Factor"])
    nt.links.new(base_ramp.outputs["Color"], mix_edge.inputs["A"])

    # Ambient Occlusion crevice darkening
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.16 * height
    nt.links.new(mix_edge.outputs["Result"], ao.inputs["Color"])

    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.22
    ao_ramp.color_ramp.elements[0].color = (0.16, 0.17, 0.19, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.90
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.blend_type = 'MULTIPLY'
    mix_ao.inputs["Factor"].default_value = 0.92
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao_ramp.outputs["Color"], mix_ao.inputs["B"])

    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    # Fine mineral grain bump
    noise_micro = nt.nodes.new("ShaderNodeTexNoise")
    noise_micro.inputs["Scale"].default_value = 36.0 / max(height, 0.01) * 2.0
    noise_micro.inputs["Detail"].default_value = 12.0
    noise_micro.inputs["Roughness"].default_value = 0.72
    nt.links.new(geom.outputs["Position"], noise_micro.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.42
    bump.inputs["Distance"].default_value = 0.008 * height
    nt.links.new(noise_micro.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Roughness variation
    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.0
    rough_map.inputs["From Max"].default_value = 1.0
    rough_map.inputs["To Min"].default_value = 0.74
    rough_map.inputs["To Max"].default_value = 0.96
    nt.links.new(noise_macro.outputs["Fac"], rough_map.inputs["Value"])
    nt.links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    return mat

def build_eye_material(name="GolemEyeGlow"):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.85, 1.0, 0.18, 1.0)
    bsdf.inputs["Emission Color"].default_value = (0.85, 1.0, 0.18, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 10.0
    bsdf.inputs["Roughness"].default_value = 0.18
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat

def weld_gltf_splits(obj):
    obj.data = obj.data.copy()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def apply_rock_sculpt(obj, height, basalt_mat, tex_voronoi, tex_clouds):
    # Apply transforms so displacement operates cleanly in world scale
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Determine bounding size of this part so small pebbles aren't deleted by large voxel size
    dims = obj.dimensions
    min_dim = max(min(dims.x, dims.y, dims.z), 0.001)
    max_dim = max(dims.x, dims.y, dims.z, 0.001)

    if obj.name == "head_boulder":
        vox = min(height * 0.0030, min_dim * 0.032)
    elif obj.name in ("rubble", "back_spikes"):
        vox = min(height * 0.0040, min_dim * 0.065)
    else:
        vox = min(height * 0.0038, min_dim * 0.045)

    vox = max(vox, height * 0.0020)

    rem = obj.modifiers.new("VoxelRemesh", "REMESH")
    rem.mode = 'VOXEL'
    rem.voxel_size = vox
    rem.use_smooth_shade = False
    bpy.ops.object.modifier_apply(modifier=rem.name)

    # Displace 1: Crisp planar Voronoi chisel facets
    d1 = obj.modifiers.new("VoronoiFacets", "DISPLACE")
    d1.texture = tex_voronoi
    d1.texture_coords = 'GLOBAL'
    d1.strength = -height * 0.011 if max_dim > height * 0.14 else -max_dim * 0.035
    d1.mid_level = 0.5
    bpy.ops.object.modifier_apply(modifier=d1.name)

    # Displace 2: Secondary hard rock fracture
    d2 = obj.modifiers.new("StoneClouds", "DISPLACE")
    d2.texture = tex_clouds
    d2.texture_coords = 'GLOBAL'
    d2.strength = height * 0.008 if max_dim > height * 0.14 else max_dim * 0.025
    d2.mid_level = 0.5
    bpy.ops.object.modifier_apply(modifier=d2.name)

    # Very light smooth just to break regular voxel steps while preserving hard angular bevels
    sm = obj.modifiers.new("Smooth", "SMOOTH")
    sm.factor = 0.22
    sm.iterations = 1
    bpy.ops.object.modifier_apply(modifier=sm.name)

    # Flat shading emphasizes crisp chiseled rock planes
    for p in obj.data.polygons:
        p.use_smooth = False

    obj.data.materials.clear()
    obj.data.materials.append(basalt_mat)
    obj.select_set(False)

def setup_studio_lighting_and_cam(mins, maxs):
    center = (mins + maxs) * 0.5
    size = maxs - mins
    height = max(size.z, 0.01)

    # World dark neutral backdrop
    world = bpy.data.worlds.new("GolemStudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.045, 0.048, 0.055, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    def add_area(name, loc, energy, scale, color=(1.0, 1.0, 1.0)):
        ldata = bpy.data.lights.new(name=name, type='AREA')
        ldata.energy = energy
        ldata.size = scale
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        direction = center - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return lobj

    dist = height * 2.2
    add_area("KeyLight", (center.x + dist * 0.7, center.y - dist * 0.9, center.z + dist * 0.6), 450 * (height ** 2), height * 0.9, (1.0, 0.97, 0.93))
    add_area("RimLight", (center.x - dist * 0.8, center.y + dist * 0.8, center.z + dist * 0.7), 380 * (height ** 2), height * 0.8, (0.78, 0.88, 1.0))
    add_area("FillLight", (center.x - dist * 0.9, center.y - dist * 0.6, center.z - dist * 0.1), 160 * (height ** 2), height * 1.1, (0.85, 0.90, 1.0))

    cam_data = bpy.data.cameras.new("QACam")
    cam_data.lens = 50.0
    cam_data.clip_start = 0.01
    cam_data.clip_end = max(1000.0, height * 20.0)
    cam_obj = bpy.data.objects.new("QACam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    return center, height, cam_obj

def point_cam(cam_obj, pos, target):
    cam_obj.location = Vector(pos)
    direction = Vector(target) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

def render_views(center, height, cam_obj, mesh_objs):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    scene.render.image_settings.file_format = 'PNG'

    d = height * 1.95
    views = {
        "front": (center.x, center.y - d, center.z + height * 0.04),
        "three_quarter": (center.x + d * 0.58, center.y - d * 0.82, center.z + height * 0.14),
        "back": (center.x, center.y + d, center.z + height * 0.06),
    }
    for name, pos in views.items():
        point_cam(cam_obj, pos, center)
        scene.render.filepath = os.path.join(QA_DIR, f"{name}.png")
        bpy.ops.render.render(write_still=True)

    # Wireframe render on decimated LOD0 proxy? No, show actual high-poly/LOD0 wireframe clearly.
    # Let's render wireframe of the LOD0 copy if available, or cloned high-poly wireframe!
    # We'll handle wireframe via helper passed objects.

def main():
    t0 = time.perf_counter()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=INPUT_GLB)

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    mins, maxs = assembly_bounds(mesh_objs)
    height = max(maxs.z - mins.z, 0.01)
    print(f"Imported assembly bounds: mins={tuple(round(x, 4) for x in mins)}, maxs={tuple(round(x, 4) for x in maxs)}, height={height:.4f}")

    print_stage_counts("STAGE A0: RAW GLTF IMPORTED (WITH UV/NORMAL CORNER SPLITS)", mesh_objs)
    for o in mesh_objs:
        weld_gltf_splits(o)

    # Normalize mm -> meters for standard glTF/UE5 scale if imported in millimeters
    if height > 100.0:
        scale_factor = 0.001
        for o in mesh_objs:
            o.scale = o.scale * scale_factor
            o.location = o.location * scale_factor
        bpy.context.view_layer.update()
        mins, maxs = assembly_bounds(mesh_objs)
        height = max(maxs.z - mins.z, 0.01)
        print(f"Normalized mm -> m scale bounds: mins={tuple(round(x, 4) for x in mins)}, maxs={tuple(round(x, 4) for x in maxs)}, height={height:.4f} m")

    base_stats = print_stage_counts("STAGE A1: WELDED SCULTA BASE MESH", mesh_objs)

    # Build displacement textures scaled to model height
    tex_v = bpy.data.textures.new("RockVoronoi", type='VORONOI')
    tex_v.noise_scale = height * 0.085
    tex_v.distance_metric = 'MANHATTAN'

    tex_c = bpy.data.textures.new("RockClouds", type='CLOUDS')
    tex_c.noise_scale = height * 0.055
    tex_c.noise_depth = 3
    tex_c.noise_type = 'HARD_NOISE'

    basalt_mat = build_basalt_material(height=height)
    eye_mat = build_eye_material()

    bpy.ops.object.select_all(action='DESELECT')
    for obj in mesh_objs:
        if obj.name in ("eye_l", "eye_r"):
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            obj.data.materials.clear()
            obj.data.materials.append(eye_mat)
        else:
            apply_rock_sculpt(obj, height, basalt_mat, tex_v, tex_c)

    hp_stats = print_stage_counts("STAGE B: BLENDER HIGH-POLY ROCK SCULPT", mesh_objs)

    # Save blend & high-poly GLB
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh_objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_HP_GLB,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_materials='EXPORT',
    )

    # Setup lights/cam & render Cycles High-Poly QA views
    center, height, cam_obj = setup_studio_lighting_and_cam(mins, maxs)
    render_views(center, height, cam_obj, mesh_objs)

    # Create Game LOD0 (~40K-55K tris) with Smart UV + Cycles PBR bake (2048x2048 Normal, AO, Diffuse, Roughness)
    # First clone stone parts into a single joined LOD0 mesh for unified UV atlas baking (keeping eyes separate)
    lod_stones = []
    for o in mesh_objs:
        if o.name in ("eye_l", "eye_r"):
            continue
        dup = o.copy()
        dup.data = o.data.copy()
        bpy.context.collection.objects.link(dup)
        lod_stones.append(dup)

    bpy.ops.object.select_all(action='DESELECT')
    for d in lod_stones:
        d.select_set(True)
    bpy.context.view_layer.objects.active = lod_stones[0]
    bpy.ops.object.join()
    lod_stone = bpy.context.view_layer.objects.active
    lod_stone.name = "golem_body_lod0"

    # Decimate stone assembly to ~45,000 tris for clean LOD0 topology
    cur_tris = sum(max(1, len(p.vertices) - 2) for p in lod_stone.data.polygons)
    target_tris = 45000
    ratio = min(1.0, target_tris / max(cur_tris, 1))
    dec = lod_stone.modifiers.new("LOD0Decimate", "DECIMATE")
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = ratio
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)

    # Weld / clean & Smart UV Unwrap LOD0
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(55.0), island_margin=0.015)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Bake 2048x2048 Diffuse, Roughness, and Ambient Occlusion directly from procedural shader onto LOD0 UVs
    # Note: we also bake Selected-to-Active Normal map from High-Poly joined temporary copy!
    hp_copies = []
    for o in mesh_objs:
        if o.name in ("eye_l", "eye_r"):
            continue
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        hp_copies.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in hp_copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = hp_copies[0]
    bpy.ops.object.join()
    hp_joined = bpy.context.view_layer.objects.active
    hp_joined.name = "HP_BAKE_SRC"

    # Prepare baked material on lod_stone
    bake_mat = build_basalt_material(name="GolemBakedLOD0", height=height)
    lod_stone.data.materials.clear()
    lod_stone.data.materials.append(bake_mat)

    def make_bake_img(img_name, colorspace='sRGB'):
        img = bpy.data.images.new(img_name, width=2048, height=2048, alpha=False)
        img.colorspace_settings.name = colorspace
        return img

    img_diff = make_bake_img("golem_diffuse", 'sRGB')
    img_ao = make_bake_img("golem_ao", 'Non-Color')
    img_rough = make_bake_img("golem_roughness", 'Non-Color')
    img_norm = make_bake_img("golem_normal", 'Non-Color')

    nt = bake_mat.node_tree
    img_node = nt.nodes.new("ShaderNodeTexImage")
    nt.nodes.active = img_node

    # Configure CPU bake
    scene = bpy.context.scene
    scene.cycles.samples = 16
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = height * 0.005
    scene.render.bake.max_ray_distance = height * 0.012
    scene.render.bake.margin = 8

    # Hide everything except hp_joined & lod_stone during bake
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.hide_render = o not in (hp_joined, lod_stone)
    hp_joined.hide_render = False
    lod_stone.hide_render = False

    for pass_type, img, fname in [
        ('NORMAL', img_norm, "golem_normal.png"),
        ('AO', img_ao, "golem_ao.png"),
        ('DIFFUSE', img_diff, "golem_diffuse.png"),
        ('ROUGHNESS', img_rough, "golem_roughness.png"),
    ]:
        img_node.image = img
        if pass_type == 'DIFFUSE':
            scene.render.bake.use_pass_direct = False
            scene.render.bake.use_pass_indirect = False
            scene.render.bake.use_pass_color = True
        bpy.ops.object.select_all(action='DESELECT')
        hp_joined.select_set(True)
        lod_stone.select_set(True)
        bpy.context.view_layer.objects.active = lod_stone
        bpy.ops.object.bake(type=pass_type)
        fpath = os.path.join(TEX_DIR, fname)
        img.filepath_raw = fpath
        img.file_format = 'PNG'
        img.save()

    # Rebuild clean PBR material for LOD0 using the baked image maps
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.04
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    t_diff = nt.nodes.new("ShaderNodeTexImage"); t_diff.image = img_diff
    t_rough = nt.nodes.new("ShaderNodeTexImage"); t_rough.image = img_rough
    t_norm = nt.nodes.new("ShaderNodeTexImage"); t_norm.image = img_norm
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(t_diff.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(t_rough.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(t_norm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    # Remove hp_joined
    bpy.data.objects.remove(hp_joined, do_unlink=True)

    lod0_objs = [lod_stone] + [o for o in mesh_objs if o.name in ("eye_l", "eye_r")]
    lod0_stats = print_stage_counts("STAGE C: GAME LOD0 (BAKED PBR)", lod0_objs)

    # Export LOD0 GLB
    bpy.ops.object.select_all(action='DESELECT')
    for o in lod0_objs:
        o.hide_render = False
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_LOD0_GLB,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_materials='EXPORT',
    )

    # Wireframe QA render of LOD0 so individual polygon flow & edge silhouettes are crisp & readable
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.hide_render = True
    lod_stone.hide_render = False
    wf_copy = lod_stone.copy()
    wf_copy.data = lod_stone.data.copy()
    bpy.context.collection.objects.link(wf_copy)
    wf_copy.hide_render = False
    lod_stone.hide_render = True

    wf_mat = bpy.data.materials.new("WireMat")
    wf_mat.use_nodes = True
    wf_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.68, 0.78, 0.90, 1.0)
    wf_mat.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.35, 0.55, 0.80, 1.0)
    wf_mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.65
    wf_copy.data.materials.clear()
    wf_copy.data.materials.append(wf_mat)

    wf_mod = wf_copy.modifiers.new("WireframeQA", "WIREFRAME")
    wf_mod.thickness = height * 0.0014
    wf_mod.use_replace = True
    wf_mod.use_even_offset = False

    point_cam(cam_obj, (center.x + height * 1.95 * 0.55, center.y - height * 1.95 * 0.84, center.z + height * 0.14), center)
    scene.cycles.samples = 24
    scene.render.filepath = os.path.join(QA_DIR, "wireframe_lod0.png")
    bpy.ops.render.render(write_still=True)

    # Also render LOD0 shaded three-quarter so user can compare High-Poly vs Baked LOD0
    bpy.data.objects.remove(wf_copy, do_unlink=True)
    for o in lod0_objs:
        o.hide_render = False
    scene.render.filepath = os.path.join(QA_DIR, "lod0_baked_3q.png")
    bpy.ops.render.render(write_still=True)

    elapsed = time.perf_counter() - t0
    print(f"\nPipeline completed in {elapsed:.2f}s")
    print(f"Files written:\n  {OUT_BLEND}\n  {OUT_HP_GLB}\n  {OUT_LOD0_GLB}\n  {TEX_DIR}\n  {QA_DIR}")

if __name__ == "__main__":
    main()
