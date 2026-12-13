# SCULTA PHASE 2.1 — SCULPT ENGINE CORRECTNESS AUDIT REPORT

## 1. Code Paths Inspected
- `crates/sculta-core/src/sculpt.rs`: `SpatialGrid`, `SculptSession::new`, `apply_brush`, `apply_single_pass`, `update_dirty_normals`, `apply_stroke`, `Falloff::eval`, `SymmetryAxis`, `SculptMask`.
- `crates/sculta-lang/src/pipeline.rs`: `sculpt_draw`..`sculpt_scrape`, `sculpt_stroke`.

## 2. Bugs Discovered & Fixes Implemented
1. **Critical — Stale `SpatialGrid` on Vertex Movement (`sculpt.rs`):**
   - *Bug:* `SpatialGrid::build` was called once in `SculptSession::new`, and `apply_single_pass` mutated `mesh.verts[vi]` without updating the vertex's grid cell. Strong `Draw`/`Inflate` strokes moving vertices into new cells caused subsequent brushes at the new position to miss those vertices.
   - *Fix:* Added `vert_cells: Vec<(i32, i32, i32)>` and `SpatialGrid::update_vertex(vi, new_pos)` (`O(1)` `swap_remove` + re-insert only when `new_key != old_key`).
2. **Custom Falloff `NaN` Guard (`sculpt.rs`):**
   - *Bug:* `f64::NAN.clamp(0.0, 1.0)` returns `NaN` in Rust.
   - *Fix:* Added `if v.is_finite() { v.clamp(0.0, 1.0) } else { 0.0 }` in `Falloff::Custom`.

## 3. Test & Regression Results
- `cargo test -p sculta-core --test sculpt_phase2 --locked`: **6 passed, 0 failed** (including `spatial_grid_stays_exact_after_large_displacement` brute-force parity, `falloff_bounds_and_custom_nan_safety`, `symmetry_plane_no_double_application_and_yz_symmetry`).
- `cargo test -p sculta-lang -p sculta-mcp --locked`: **0 failures**.
- `cargo fmt --check`: Reported pre-existing formatting diffs in untouched `sculta-cad` files (`cnc_dfm.rs`, `fits.rs`, `lib.rs`).
- **Live MCP (`sculta-mcp.exe`):** Chained `sculpt_draw` -> `sculpt_inflate` at displaced position -> `sculpt_smooth` passed with `strict: true` (`isError=False`).

## 4. Before / After Release Benchmarks (`--release`, single-threaded CPU)
| Mesh Size | Phase 2 `brush_med` | Phase 2.1 `brush_med` (with `update_vertex`) | Phase 2.1 `brush_p95` |
| --- | ---: | ---: | ---: |
| **10K** (`10,082` tris) | 0.03 ms | **0.03 ms** | 0.07 ms |
| **100K** (`100,352` tris) | 0.45 ms | **0.35 ms** | 0.53 ms |
| **500K** (`500,000` tris) | 2.16 ms | **1.92 ms** | 2.95 ms |
| **1M** (`999,698` tris) | 4.56 ms | **4.34 ms** | 6.09 ms |

## 5. Remaining Limitations
- Topology-preserving sculpting does not subdivide/remesh stretched triangles (deferred to Phase 3).
- Extreme displacement amplitudes relative to local edge length can still self-intersect if `max_displacement` is left unbounded (`0.0`).

**Status:** Phase 2.1 complete. Stopped and awaiting approval before Phase 3.
