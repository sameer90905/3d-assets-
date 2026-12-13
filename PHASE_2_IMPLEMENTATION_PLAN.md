# ANANDARA — PHASE 2: NURBS & SURFACE IMPLEMENTATION PLAN

**Branch:** `anandara-geometry-upgrade`  
**Status:** Design Proposal (Awaiting Approval)

---

## 1. Existing vs. Proposed Capabilities

| Capability | Existing | Proposed (Phase 2) |
|---|---|---|
| Clamped uniform NURBS curve | `sculta-core::curves::eval_nurbs_3d` | Preserved unchanged |
| Custom knot vector NURBS curve | Missing | `eval_nurbs_3d_with_knots(ctrl, weights, knots, degree, segs)` |
| NURBS curve derivatives & tangent | Missing | `nurbs_derivative`, `nurbs_tangent` (rational quotient rule) |
| Knot insertion & refinement | Missing | `nurbs_insert_knot` (Boehm's algorithm for curves & surfaces) |
| Continuity analysis | Missing | `nurbs_continuity(knots, degree)` ($C^k$ per interior knot) |
| Rational NURBS surface (`NurbsSurface`) | `sculta-cad::nurbs::NurbsSurface` | Promoted to `sculta-core::nurbs::NurbsSurface`, re-exported in `sculta-cad` |
| Surface 1st partials & normals | `eval_point_and_partials`, `eval_point_and_normal` | Preserved in `sculta-core::nurbs` |
| Surface 2nd partials ($S_{uu}, S_{uv}, S_{vv}$) | Missing | `eval_point_and_second_partials` on `NurbsSurface` |
| Coons & bilinear patches | `NurbsSurface::coons_patch`, `bilinear_patch` | Preserved + exposed to Sculta-Pipe |
| Surface tessellation to `PolyMesh` | `NurbsSurface::tessellate` | Preserved + exposed to Sculta-Pipe |

---

## 2. Files Requiring Modification

1. **`crates/sculta-core/src/nurbs.rs`** *(new module, promoted from `sculta-cad/src/nurbs.rs`)*:
   - Core `NurbsSurface`, `NurbsTessOptions`, `eval_point_and_second_partials`, `insert_knot_u` / `insert_knot_v`, `continuity_u` / `continuity_v`.
2. **`crates/sculta-core/src/lib.rs`**:
   - Export `pub mod nurbs;`.
3. **`crates/sculta-core/src/curves.rs`**:
   - Add `eval_nurbs_3d_with_knots`, `nurbs_derivative`, `nurbs_tangent`, `nurbs_insert_knot`, `nurbs_continuity`.
4. **`crates/sculta-cad/src/nurbs.rs`**:
   - Re-export `sculta_core::nurbs::{NurbsSurface, NurbsTessOptions}` (or thin wrapper preserving `CadError::Nurbs`) so `sculta-cad` has zero duplicated code and 100% API compatibility.
5. **`crates/sculta-lang/src/pipeline.rs` & `crates/sculta-lang/src/lib.rs`**:
   - Extend `nurbs(...)` with optional `knots=` parameter.
   - Add `nurbs_surface(grid, degree_u=3, degree_v=3, u_segs=24, v_segs=24, weights=, knots_u=, knots_v=)` returning a `PolyMesh`.
   - Add `coons_patch(u0, u1, v0, v1, u_segs=24, v_segs=24)` returning a `PolyMesh`.
   - Update `spec_topic("curves")` for MCP `inspect(topic="curves")`.

---

## 3. AI-Accessible Sculta-Pipe Design (Stage 2)

- **`nurbs(pts, degree=3, segs=32, weights=, knots=)`**:
  - Backward-compatible; `knots=` validates `len == len(pts) + degree + 1` and non-decreasing finite values.
- **`nurbs_surface(grid, degree_u=3, degree_v=3, u_segs=24, v_segs=24, weights=, knots_u=, knots_v=)`**:
  - `grid`: 2D list of `(x,y,z)` points (`nu × nv`, `nu >= 2, nv >= 2`).
  - Returns tessellated `PolyMesh` (can be piped into `| solidify(t)` for watertight 3D printing/CAD).
- **`coons_patch(u0, u1, v0, v1, u_segs=24, v_segs=24)`**:
  - 4 boundary 3D curves (e.g. from `bezier(...)` or `nurbs(...)`), returns tessellated `PolyMesh`.

---

## 4. Proposed Tests

- Unit & integration tests in `crates/sculta-core/tests/nurbs_phase2.rs`:
  1. Custom knot vector NURBS curve evaluation & endpoint clamping.
  2. Rational weights (e.g. exact circular arc with weight $\sqrt{2}/2$).
  3. NURBS curve derivatives & unit tangents.
  4. Boehm knot insertion invariance (curve & surface geometry unchanged after knot insertion).
  5. Continuity analysis ($C^2$ vs $C^1$ vs $C^0$ at repeated knots).
  6. `NurbsSurface` evaluation, 1st & 2nd partial derivatives, normals, and tessellation.
  7. `coons_patch` boundary matching.
  8. Degenerate & invalid inputs (non-rectangular grid, negative/zero weights, decreasing knots, mismatched knot length).
- `sculta-cad` existing tests (`cargo test -p sculta-cad`) to verify zero regressions.
- `sculta-lang` & `sculta-mcp` tests.
