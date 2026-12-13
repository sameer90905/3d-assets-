# SCULTA PHASE 0 — BASELINE & SOURCE CAPABILITY AUDIT REPORT

## 1. Environment Verification
- **Git:** `git version 2.56.1.windows.1`
- **Rustc:** `rustc 1.100.0 (0ef1bc386 2026-11-09)`
- **Cargo:** `cargo 1.100.0 (3acc79c0c 2026-11-05)`
- **Python:** `Python 3.11.9`
- **Local Development Checkout:** `D:\ANANDARA_ENGINE\local-tools\sculta-high-quality`
- **Separate Build Directory:** `D:\ANANDARA_ENGINE\local-tools\sculta-high-quality-output\build`
- **Audit Evidence Directory:** `D:\ANANDARA_ENGINE\local-tools\sculta-high-quality-output\audit_20261213_2108`

## 2. Exact Repository Revision & Source Integrity
- **Upstream Clone Source:** `https://github.com/wrong-nebula/sculta.git` (`origin` remote removed)
- **Commit SHA:** `ad920b892b0e4db71b7876c4367418a1d02ffeca`
- **Branch:** `local/high-quality`
- **Working Tree:** Clean (unchanged upstream baseline)
- **Archive:** `baseline-source.zip` (`6,930,175` bytes)

## 3. Baseline Test Results (`cargo test --workspace --locked`)
- **Exit Code:** `101`
- **Duration:** `49.8s`
- **Aggregate Counts:** `93 passed; 1 failed; 0 ignored`
- **Failure Detail:** `sculta-core` (`fs_roots::tests::mcp_root_args_reject_unknown_flags` panicked at `crates\sculta-core\src\fs_roots.rs:180:18`: `"--root '/tmp' is not a folder"` — Windows-specific `/tmp` path assumption in upstream test).
- **Full Log:** `baseline-tests.txt`

## 4. Modelling-Language Audit (`sculta spec`)
- **Exit Code:** `0` (`spec.txt` & `spec-errors.txt` captured; `--gbnf` and `--topic deform|curves|uv|remesh|scene` captured in `spec-topics.txt`).
- **Core Capabilities:** Parametric primitives (`box`, `cyl`, `cone`, `sphere`, `icosphere`, `torus`, `pipe`, `revolve`, `extrude2d`, `loft`, `sheet`, `gear`, `arc_tube`, `tube`, `thread`, `text3d`), booleans (`add`, `cut`, `intersect`), `subsurf`, `bevel`, `extrude`, `inset`, `solidify`, `deform` (`bend`, `twist`, `taper`, `curve`, `lattice`), `bezier`, `nurbs`, `sweep`, `unwrap`, `tangents`, `decimate`, `remesh`, `bisect`, `vcolor`, `mat`.

## 5. Capability Inventory Summary
Full per-file breakdown is recorded in `capability-inventory.md`:
- **Implemented (`A`):** Primitives, Booleans, `loft`/`sweep`, `subsurf`, `deform`, `unwrap`, `tangents`, `decimate`, scalar `mat`/`vcolor`, strict manifold validation (`WT=ok NM=0`).
- **Partially Implemented (`B`) / Internal Only (`D`/`E`):** `sculta-cad/src/nurbs.rs` (NURBS surfaces & Coons patches not exposed in `sculta-core`/Sculta-Pipe/MCP); `remesh.rs` (no quad/QuadriFlow remeshing); `uv.rs` (no texel-density/distortion/overlap QA metrics); `smooth`/`flat` (shading normals only).
- **Missing (`C` / `F`):** Procedural displacement/noise sculpting, brush/multi-res sculpting, quad edge-flow retopology, image-based PBR textures, and raycast normal/AO baking (currently handled externally via Blender 5.2.1).

## 6. Existing MCP Exposure
`crates/sculta-mcp/src/main.rs` exposes 4 tools: `eval` (with `strict: true`, `out`, `scene`, `size`, `view`), `inspect` (`part`, `lint`, `topic`), `tx` (`checkpoint`, `rollback`, `undo`, `reset`), and `export` (`.glb`, `.step`, `.3mf`, `.stl`, `.obj`, `.svg`, `.png`, `.blend`).

## 7. Architectural Weaknesses & Recommended Priorities
1. **Priority 1 — Surface & Curve Promotion:** Promote `sculta-cad/src/nurbs.rs` into `sculta-core` and expose rational NURBS, NURBS surfaces, Coons patches, and adaptive Bézier sampling in Sculta-Pipe + MCP.
2. **Priority 2 — Procedural Displacement & High-Poly Detail:** Add deterministic noise/Voronoi/heightmap vertex displacement and curvature-aware subdivision in `sculta-core`.
3. **Priority 3 — UV QA & Image PBR / Baking:** Add UV distortion/overlap diagnostics and optional baked texture/normal-map export hooks.
4. **Risks:** Breaking deterministic `WT=ok NM=0` invariants, memory spikes on high-poly voxel/subdivision ops, and Windows path assumptions (`fs_roots.rs`).

**Status:** Phase 0 complete. No Sculta source files were modified. Awaiting approval before Phase 1.
