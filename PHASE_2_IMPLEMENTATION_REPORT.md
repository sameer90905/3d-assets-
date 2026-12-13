# ANANDARA — PHASE 2: NURBS & SURFACE IMPLEMENTATION REPORT

**Branch:** `anandara-geometry-upgrade`  
**Repository:** `D:\ANANDARA_ENGINE\sculta`  
**Status:** **COMPLETE (Pending `sculta-mcp.exe` stop/rebuild/reload for live MCP)**

---

## 1. Implemented Capabilities

1. **Promoted `NurbsSurface` & `NurbsTessOptions` to `sculta-core::nurbs`:**
   - Moved core rational tensor-product NURBS surface evaluation, Coons patch, bilinear patch, and quad-grid tessellation into `crates/sculta-core/src/nurbs.rs`.
   - Preserved 100% of `sculta-cad::nurbs::NurbsSurface` public API and `CadError::Nurbs` error types via thin delegation in `crates/sculta-cad/src/nurbs.rs`.
   - Added `eval_point_and_second_partials`, `insert_knot_u`, `insert_knot_v`, `continuity_u`, and `continuity_v`.
2. **Extended NURBS Curves in `crates/sculta-core/src/curves.rs`:**
   - `eval_nurbs_3d_with_knots`: custom knot vector evaluation.
   - `nurbs_derivative` & `nurbs_tangent`: rational quotient-rule first derivative and unit tangent.
   - `nurbs_insert_knot`: Boehm's knot insertion in homogeneous 4D coordinates.
   - `nurbs_continuity`: $C^k$ continuity analysis from interior knot multiplicity.
3. **Sculta-Pipe & MCP Spec Integration (`crates/sculta-lang/src/pipeline.rs`, `lib.rs`):**
   - Extended `nurbs(..., weights=, knots=)`.
   - Added `nurbs_surface(grid, degree_u=3, degree_v=3, u_segs=24, v_segs=24, weights=, knots_u=, knots_v=)` -> open `PolyMesh` (pipe `| solidify(t)` for watertight solid).
   - Added `coons_patch(u0, u1, v0, v1, u_segs=24, v_segs=24)` -> open `PolyMesh`.
   - Updated `spec_topic("curves")` for MCP `inspect(topic="curves")`.

---

## 2. Modified and Added Files

- **Added:** `crates/sculta-core/src/nurbs.rs`, `crates/sculta-core/tests/nurbs_phase2.rs`
- **Modified:** `crates/sculta-core/src/lib.rs`, `crates/sculta-core/src/curves.rs`, `crates/sculta-cad/src/nurbs.rs`, `crates/sculta-lang/src/pipeline.rs`, `crates/sculta-lang/src/lib.rs`

---

## 3. Test & Benchmark Results

| Suite | Result | Notes |
|---|---|---|
| `sculta-core` (`--test nurbs_phase2`, `--release`) | **7 / 7 PASS** | Rational quarter-circle, derivatives/tangents, knot insertion invariance, continuity, 2nd partials, invalid inputs, benchmark |
| `sculta-cad` (`--test cad_pipeline`) | **11 / 11 PASS** | Zero regressions; `nurbs_coons_patch_evaluates_and_tessellates` passes |
| `sculta-lang` (`--test validation`) | **37 / 37 PASS** | Zero regressions |
| `sculta-mcp` (unit + `root_args`) | **21 / 21 + 2 / 2 PASS** | Zero regressions |
| Pre-existing upstream failure | `fs_roots::tests::mcp_root_args_reject_unknown_flags` | Windows-path issue (`--root '/tmp' is not a folder`) |

### Release Performance Benchmark
- `NurbsSurface::eval_point` (1,000 calls): **`552.6 µs`** (`~0.55 µs/call`)
- `NurbsSurface::tessellate` (`24×24`, `576` faces): **`410.9 µs`**

---

## 4. Sculta-Pipe Examples for AI Agents

```sculta
# 1. Custom-knot rational NURBS curve
arc = nurbs([(1,0,0), (1,1,0), (0,1,0)], degree=2, segs=24, weights=[1, 0.70710678, 1], knots=[0,0,0,1,1,1])

# 2. NURBS surface + solidify into watertight solid
grid = [
  [(0,0,0), (0,10,2), (0,20,0)],
  [(10,0,2), (10,10,6), (10,20,2)],
  [(20,0,0), (20,10,2), (20,20,0)]
]
shell = nurbs_surface(grid, degree_u=2, degree_v=2, u_segs=24, v_segs=24) | solidify(1.5)
```

---

## 5. Build & Live MCP Reload Note
- `sculta-mcp.exe` is currently running under Antigravity IDE, which locks the Windows executable. Stop `sculta-mcp`, run `cargo build --release --bin sculta-mcp`, and reload MCP to expose `nurbs(knots=)`, `nurbs_surface`, and `coons_patch` in live MCP `eval`.
