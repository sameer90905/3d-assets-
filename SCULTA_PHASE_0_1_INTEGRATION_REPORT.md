# SCULTA PHASE 0.1 — FEATURE PRESERVATION & INTEGRATION REPORT

## 1. Integrated Features
All Phase 1 (Adaptive Bézier) and Phase 2 (Rational NURBS & Coons Patch) capabilities have been ported into `D:\ANANDARA_ENGINE\local-tools\sculta-high-quality` (`branch: local/high-quality`):
- **Bézier Engine:** Adaptive curvature-aware sampling (`tolerance`, `min_segments`, `max_segments`), first/second derivatives, normalized tangents, curvature, arc-length estimation & uniform sampling (`curves.rs`, `bezier_phase1.rs`).
- **NURBS Engine:** Rational NURBS curves with custom knot vectors & weights, NURBS surfaces, Coons patches, knot insertion, continuity analysis, and `PolyMesh` tessellation (`sculta-core/src/nurbs.rs`, `sculta-cad/src/nurbs.rs`, `nurbs_phase2.rs`).
- **Sculta-Pipe & MCP:** Full exposure in `sculta-lang` (`pipeline.rs`, `lib.rs`) and `inspect(topic="curves")`.

## 2. Test Results (`CARGO_TARGET_DIR = D:\ANANDARA_ENGINE\local-tools\sculta-high-quality-output\build`)
- `bezier_phase1`: **7 passed, 0 failed** (`0.04s`)
- `nurbs_phase2`: **34 passed, 0 failed** (`6.29s`)
- `cargo test --workspace --locked`: All ported Phase 1/2, `sculta-lang`, `sculta-cad`, and `sculta-mcp` suites passed; `WORKSPACE_EXIT: 101` solely due to the pre-existing Windows `/tmp` test (`fs_roots::tests::mcp_root_args_reject_unknown_flags`).

## 3. Release Build & Live MCP Acceptance
- **Release Binary:** `D:\ANANDARA_ENGINE\local-tools\sculta-high-quality-output\build\release\sculta-mcp.exe` (`BUILD_EXIT: 0`)
- **Live JSON-RPC Verification:**
  - `inspect(topic="curves")`: `isError=False` (`Sculta-Pipe // Curves & Surfaces:`)
  - Adaptive Bézier (`tube(bezier(..., tolerance=0.05, max_segments=32), r=10)`): `isError=False`, `OK [1.32ms]`
  - Rational NURBS (`tube(nurbs(..., degree=2, weights=[1,2,1], knots=[0,0,0,1,1,1]), r=10)`): `isError=False`, `OK [1.03ms]`
  - NURBS Surface (`nurbs_surface(...) | solidify(2)`): `isError=False`, `OK [4.68ms]`
  - Coons Patch (`coons_patch(...) | solidify(2)`): `isError=False`, `OK [4.60ms]`
  - Invalid degree rejection (`nurbs` with 3 points, default `degree=3`): `isError=True` (`invalid nurbs degree 3 for 3 control points`)

**Status:** Phase 0.1 complete. Original `D:\ANANDARA_ENGINE\sculta` untouched. Stopped and awaiting approval before Phase 1.
