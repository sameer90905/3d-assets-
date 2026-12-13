# SCULTA PHASE 2 — NATIVE RUST PROCEDURAL SCULPTING DESIGN

## 1. Architecture Overview
- **New Core Module:** `crates/sculta-core/src/sculpt.rs` (exported via `pub mod sculpt;` in `crates/sculta-core/src/lib.rs`).
- **Topology Contract:** Preserves mesh topology (`verts` count and `faces` connectivity unchanged).
- **Zero Heavyweight Dependencies:** Pure-Rust spatial hashing (`SpatialGrid`), CSR vertex-neighbor adjacency, and incremental normal updates.

## 2. `SculptSession` & Spatial Acceleration
To avoid rebuilding adjacency or scanning all vertices on every brush sample:
1. **`SpatialGrid` (Uniform 3D Hash Grid):**
   - Cell size calibrated to brush radius (or mesh extent / 32).
   - Built once per `SculptSession::new(&mesh)` in `O(V)`.
   - `query_sphere(center, radius, &mut scratch_indices)` visits only overlapping grid cells, returning candidate vertex indices in `O(k)` localized time.
2. **Vertex-Face & Vertex-Neighbor CSR Adjacency:**
   - Built once per `SculptSession::new(&mesh)` for `Smooth` brush neighborhood queries and incremental normal updates.
3. **Incremental Normal Updates:**
   - Only faces incident to vertices modified by a brush sample have their face normals recomputed; only those vertices' normals are re-normalized.
4. **Reusable Scratch Buffers:**
   - `candidates: Vec<usize>`, `touched: Vec<usize>`, `dirty_faces: Vec<u32>` stored inside `SculptSession` to eliminate per-stroke heap allocations.

## 3. Brush System (`BrushKind` & `BrushParams`)
- **8 Independent Brushes:**
  - `Draw`: Displaces along explicit `direction` or local vertex normal.
  - `Inflate`: Expands outward along local vertex normals (skips degenerate zero-normals).
  - `Deflate`: Contracts inward along local vertex normals.
  - `Smooth`: Localized Laplacian smoothing over `1`-ring neighbors (boundary-safe).
  - `Flatten`: Projects vertices toward the local average plane `(plane_point, plane_normal)`.
  - `Crease`: Carves narrow localized groove along stroke/plane normal with pinch-inward sharpening.
  - `Pinch`: Pulls vertices radially toward `center`.
  - `Scrape`: Flattens only vertices protruding above the local reference plane.
- **Falloff Profiles (`Falloff`):** `Linear`, `Smoothstep`, `Spherical`, `Gaussian`, `Sharp`, `Custom(fn)` — precomputed `t = d / radius` in `[0, 1]`.

## 4. Strokes, Masks & Symmetry
- **Stroke Interpolation (`SculptStroke`):** Linearly interpolates sparse `StrokeSample`s when spacing exceeds `radius * 0.35`, evaluating samples in deterministic order with `AtomicBool` cancellation checks.
- **Vertex Masks (`SculptMask`):** Per-vertex `[0.0, 1.0]` weights (`0.0` = unprotected, `1.0` = fully masked/frozen), supporting `invert()`.
- **Symmetry (`SymmetryAxis`):** `None`, `X`, `Y`, `Z` (with configurable plane offset). Vertices within `1e-6` of the symmetry plane are not double-applied.
