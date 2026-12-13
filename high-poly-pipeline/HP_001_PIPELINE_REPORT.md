# ANANDARA — HP-001: Blender 5.2.1 High-Poly Asset Production Pipeline Report

**Blender Version:** `Blender 5.2.1 LTS` (`C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`)  
**Source Preserved:** `D:\ANANDARA_ENGINE\char001_stage3_2_final.glb` (`torso_neck`: `823` verts, `1,200` tris)  
**Working Directory:** `D:\ANANDARA_ENGINE\high-poly-pipeline\`  
**Profile Run:** `STANDARD` (`33.26s` total wall time)

---

## 1. Pipeline Stages Executed (`hp_pipeline.py` + `pipeline_config.json`)
1. **High-Poly Construction (`char001_torso_highpoly.glb`, `9.37 MB`):**
   - Duplicated `torso_neck`, applied Voxel Remesh (`voxel_size = 0.0045 m`), Corrective Smooth (`3` iters), Multires Catmull-Clark (`level 1`), and parametric pectoral/abdominal relief.
   - **High-Poly Mesh:** **`167,242` vertices**, **`167,240` faces**, **`334,480` triangles**.
2. **QuadriFlow Retopology + Shrinkwrap (`char001_torso_lod0.glb`, `1.86 MB`):**
   - QuadriFlow (`target_faces = 17,500`) + `SHRINKWRAP` (`NEAREST_SURFACEPOINT`).
   - **LOD0 Mesh:** **`16,423` vertices**, **`16,421` quads**, **`32,842` triangles**.
   - **Surface Deviation:** `mean = 0.0000 mm`, `max = 0.0001 mm` against high-poly BVH.
   - *(Note: Automated QuadriFlow output is clean all-quad topology for static/baking validation; final UE5.5 deformation requires targeted shoulder/clavicle edge-loop review during rigging.)*
3. **UV Unwrapping & Validation (`char001_torso_uv_layout.png`):**
   - `smart_project(angle=45°, margin=0.01)`: `u ∈ [0.0034, 0.9966]`, `v ∈ [0.0034, 0.8140]`, zero overlaps, non-inverted islands.
4. **Cycles PBR Baking (`2048×2048` PNG, `32` samples CPU):**
   - `textures/torso_normal.png` (`802 KB`, tangent-space normal, selected-to-active)
   - `textures/torso_ao.png` (`475 KB`)
   - `textures/torso_basecolor.png` (`143 KB`)
   - `textures/torso_roughness.png` (`140 KB`)
   - Wired into `Principled BSDF` + `ShaderNodeNormalMap` for glTF 2.0 `.glb` export.
5. **LOD Generation (Decimate Collapse):**
   - **LOD0:** `32,842` tris (`1.86 MB`)
   - **LOD1:** `18,000` tris (`1.52 MB`)
   - **LOD2:** `9,000` tris (`1.31 MB`)
   - **LOD3:** `4,000` tris (`1.18 MB`)

---

## 2. Visual QA & Honest Limitations
- **Inspected:** `qa/front.png`, `qa/persp.png`, `char001_torso_uv_layout.png`, `textures/torso_normal.png`.
- **Limitations Observed:**
  1. The procedural abdominal centerline step (`abs(x) < 0.01`) produced a sharp vertical groove rather than soft anatomical rectus transitions; smooth falloffs or artist brush sculpting should replace step thresholds.
  2. `qa/wireframe.png` rendered solid without wire overlay in Workbench headless mode (`show_wire` requires an active 3D viewport or Freestyle/Wireframe modifier).
  3. Only `torso_neck` was processed per HP-001 stop condition; Sculta source code and `char001_stage3_2_final.glb` were not modified.
