# ANANDARA — PHASE 2: NURBS & SURFACE SOURCE AUDIT

**Branch:** `anandara-geometry-upgrade`  
**Repository:** `D:\ANANDARA_ENGINE\sculta`  
**Stage:** 0 (Mandatory Source Audit — Read-Only)

---

## 1. Existing NURBS Capabilities

### A. `crates/sculta-core/src/curves.rs`
- `eval_nurbs_3d(ctrl, weights, degree, segs) -> Result<Vec<Vec3>, String>`
  - Evaluates a **clamped uniform** B-spline / rational NURBS 3D curve (`degree` clamped to `1..=(n-1).min(5)`, `segs` clamped to `4..=128`).
  - Uses Cox-de Boor basis recursion with optional rational weights (`weights.max(1e-6)`).
  - **Limitations:** No custom knot vectors, no curve derivatives/tangents, no knot insertion/refinement, no continuity analysis, no NURBS surface support.

### B. `crates/sculta-cad/src/nurbs.rs`
- `NurbsSurface` & `NurbsTessOptions` (419 lines, pure Rust, depends only on `sculta-core::math::Vec3`, `sculta-core::PolyMesh`, `smallvec`, `CadError`):
  - **Constructors:** `new(...)` (full validation of rectangular control net, degrees, knot lengths, non-decreasing finite knots, strictly positive finite weights), `from_step_knots(...)`, `clamped_uniform(...)`, `bilinear_patch(...)`, `coons_patch(c_u0, c_u1, c_v0, c_v1)`.
  - **Evaluation:** `domain()`, `eval_point(u, v)`, `eval_point_and_partials(u, v) -> (pos, du, dv)`, `eval_point_and_normal(u, v)`.
  - **Tessellation:** `tessellate(NurbsTessOptions { u_segs, v_segs, op_id }) -> Result<PolyMesh>` (deterministic quad-grid tessellation).
  - **Limitations:** Lives in `sculta-cad` (an opt-in plugin crate that depends on `sculta-core` and `sculta-lang`), so `sculta-core`, `sculta-lang` (Sculta-Pipe), and `sculta-mcp` cannot access it. Also lacks knot insertion/refinement, second partial derivatives ($S_{uu}, S_{uv}, S_{vv}$), and continuity analysis.

### C. `crates/sculta-lang/src/pipeline.rs` & `lib.rs`
- `nurbs` / `bspline`: accepts `points`/`pts`, `degree`/`deg` (default `3`), `segs`/`segments` (default `32`), `weights`.
- **Limitations:** No `knots` parameter on `nurbs(...)`, and no `nurbs_surface(...)` or `coons_patch(...)` operations in Sculta-Pipe or MCP `eval`.

---

## 2. Crate Dependency & Integration Architecture

- `sculta-core` $\leftarrow$ `sculta-lang` $\leftarrow$ `sculta-mcp`
- `sculta-cad` depends on `sculta-core` and `sculta-lang`.
- **Optimal Architecture:** Promote the core `NurbsSurface` & `NurbsTessOptions` into `sculta-core` (e.g., `crates/sculta-core/src/nurbs.rs`) and re-export them in `crates/sculta-cad/src/nurbs.rs` (wrapping `Result<T, String>` into `CadError::Nurbs`). This eliminates duplication, preserves 100% of `sculta-cad`'s public API, and makes NURBS surfaces natively available to `sculta-lang` and `sculta-mcp`.

---

## 3. Missing Capabilities Summary

1. **Custom knot vectors** on NURBS curves (`eval_nurbs_3d_with_knots`).
2. **NURBS curve derivatives, unit tangents, and arc-length** (rational quotient rule).
3. **Knot insertion & refinement** (Boehm's algorithm for curves & surfaces).
4. **Continuity analysis** ($C^k$ continuity order from knot multiplicity).
5. **Surface second partial derivatives** ($S_{uu}, S_{uv}, S_{vv}$) on `NurbsSurface`.
6. **Sculta-Pipe & MCP exposure** for `nurbs(..., knots=)` and `nurbs_surface(...)` / `coons_patch(...)`.

---

## 4. Risks & Potential Regressions

- **Risk 1 (`sculta-cad` compatibility):** Moving `NurbsSurface` to `sculta-core` must preserve all `sculta-cad` method signatures and `CadError::Nurbs` error types.
- **Risk 2 (Open-surface strictness in Sculta-Pipe):** `NurbsSurface::tessellate` produces an open sheet `PolyMesh` (not a closed solid). In `strict: true` mode, Sculta-Pipe's solidifier/auto-lint must either treat it as an open surface (guiding `solidify()` / `extrude`) or support `thickness=`/`solidify()` cleanly.
- **Risk 3 (Knot validation):** Unclamped or malformed knot vectors must fail with clear, deterministic errors rather than panicking or producing `NaN`.
