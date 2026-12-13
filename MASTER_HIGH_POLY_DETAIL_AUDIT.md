# ANANDARA — MASTER AUDIT: High-Poly & High-Detail 3D Generation Gaps

**Scope:** Full technical audit of why generated models (`char001_stage3_2_final.glb`, `char001_hair_stage4_1_1.glb`, `anandara_royal_blue_katana.glb`, `crimson_obsidian_sword.glb`) lack high-poly / high-detail fidelity compared to the ANANDARA reference sheets, based on direct inspection of `D:\ANANDARA_ENGINE\sculta` and the pipeline outputs.

---

## 1. Root Cause Summary (5 Core Bottlenecks)

| # | Area | Exact Gap Found | Impact on Visual Detail |
|---|---|---|---|
| **1** | **Sculta Engine Scope** | Sculta is a **CAD/CSG polyhedral kernel**, not an organic sculptor or cloth simulator. No brush sculpting, no displacement maps, no cloth fold solver, no procedural surface relief/embossing. | Characters look like smooth mannequins; armor/clothing lacks natural folds, wrinkles, and ornate filigree relief. |
| **2** | **PBR Texture & Map Pipeline** | `crates/sculta-core/src/export.rs` (lines 133–143) only exports `baseColorTexture` and `emissiveTexture` (and Sculta-Pipe `mat()` only exposes scalar PBR factors + `vcolor`). **No `normalTexture`, `metallicRoughnessTexture`, or `occlusionTexture` export or baking.** | Zero micro-surface detail (engravings, leather grain, fabric weave, hammered gold, scratches, stitches). |
| **3** | **Blender 5.2.1 Under-Utilized** | `Blender 5.2.1 LTS` was only used for headless Workbench PNG screenshots—**not** for multi-res sculpting, cloth/hair sculpting, normal/AO/roughness baking, or quad retopology. | High-detail reference elements (face eyes/nose/mouth, layered hair curls, katana tsuba filigree, cape emblem) stayed blocky. |
| **4** | **Engine Segment & Face Caps** | `loft` is clamped to `8..=128` (`pipeline.rs:3210`), `subsurf` to `0..=4` (`pipeline.rs:3778`), `max_faces_per_part` defaults to `200_000` (`scene.rs:267`), and `boolean.rs` caps repair/split at `250_000` (`boolean.rs:4211`). | Limits brute-force high-poly detail inside single Sculta parts unless split into modular sub-parts or subdivided in Blender. |
| **5** | **Topology & Script Density** | Character 001 base mesh used low-res symmetric ovals (`n=16..20`) and `subsurf(1)` (`9,448` tris total vs `35,000` LOD0 budget) as disconnected intersecting primitives rather than unified quad-flow anatomy. | Visible primitive seams at joints and lack of facial/muscular landmarks (clavicles, pectorals, eye sockets, nose, knuckles). |

---

## 2. Detailed Technical Findings (Verified from Source)

### A. Geometry Engine (`crates/sculta-core` & `crates/sculta-lang`)
- **What Sculta excels at:** Fast (~5–30 ms), strict watertight (`WT=ok NM=0`) mechanical/CAD solids, Bézier/NURBS sweeps (`eval_bezier_adaptive_3d`, `NurbsSurface`), bevels, booleans, gears, threads, and LSCM UV unwrapping (`unwrap`).
- **Where Sculta falls short for high-detail characters & fantasy props:**
  1. **No displacement / heightmap operator:** Cannot project a 2D relief/filigree mask (e.g., katana tsuba scroll work or armor trim) onto a curved surface as geometry.
  2. **No organic facial/muscle sculpting:** `loft` interpolates 2D planar Z-slices (`primitives.rs:1080`), which cannot easily model eye sockets, nostrils, lips, ears, or asymmetrical cloth folds without hundreds of hand-authored cross-sections.
  3. **Disjoint primitive joins:** Separate `torso_neck`, `arm_l/r`, `palm_l/r`, `fingers_l/r` parts interpenetrate instead of sharing continuous edge loops required for clean high-poly subdivision and UE5.5 skinning.

### B. Materials, Textures & Baking (`crates/sculta-core/src/export.rs`)
- `GlbTextures::attach()` (`export.rs:133–143`) only writes `pbrMetallicRoughness.baseColorTexture` and `emissiveTexture`.
- `normalTexture`, `metallicRoughnessTexture`, and `occlusionTexture` are **not** supported in `Material` or `mat(...)`.
- Therefore, Sculta alone **cannot** deliver normal-mapped or baked high-to-low-poly game-ready assets (`4K`/`2K` PBR texture sets).

### C. Asset-Specific Gaps Observed
1. **Character 001 (`char001_stage3_2_final.glb`, `9,448` tris):** Missing facial anatomy (eye sockets, nose, lips, ears), muscular definition, and continuous skin topology; hair (`char001_hair_stage4_1_1.glb`, `3,504` tris) uses straight 8-sided sweeps rather than sculpted layered locks with micro-strands.
2. **Royal Blue Katana (`anandara_royal_blue_katana.glb`, `~1 MB`):** Guard (`tsuba`) has 6/4 cutouts and flat spokes rather than 3D sculpted gold scroll relief, faceted diamond-cut bezel settings, and braided *tsuka-ito* diamond knots.
3. **Crimson Obsidian Sword (`crimson_obsidian_sword.glb`, `56 KB`):** Guard/pommel are beveled lofts rather than sculpted multi-layered jagged wings with recessed glowing runes.

---

## 3. Recommended Upgrade Path for True High-Poly / High-Detail Models

1. **Adopt the Proper Two-Stage Sculta + Blender 5.2 Pipeline (Already Intended in ANANDARA Standard):**
   - **Stage A (Sculta MCP):** Build exact parametric proportions, curved Bézier/NURBS spines, base blockouts, mechanical/hard-surface precision parts, and clean LSCM base UVs (`WT=ok`).
   - **Stage B (Blender 5.2.1 Automated/Interactive Sculpt & Bake):**
     - Remesh/bridge anatomical joints into continuous quad topology (`Voxel Remesh` -> `QuadriFlow` / `Multires`).
     - Sculpt organic anatomy, cloth folds, hair strands, and ornate filigree relief at **100k–1M+ high-poly** detail.
     - Bake **High-Poly → Low-Poly (`~35k` LOD0)** `4K`/`2K` **Normal, Roughness, Metallic, AO, and BaseColor** texture maps in Blender Cycles, and export the final textured + rigged `.glb`/`.fbx`.
2. **Optional Sculta Core Enhancements (if desired later):**
   - Add `normalTexture` / `metallicRoughnessTexture` / `occlusionTexture` slots to `sculta-core::Material` and `export.rs` so baked maps survive Sculta round-trips.
   - Add a `displace(heightmap, strength)` or relief-extrusion operator for hard-surface armor/weapon engravings.
