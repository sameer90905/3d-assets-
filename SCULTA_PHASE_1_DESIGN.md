# SCULTA PHASE 1 — NATIVE RUST DISPLACEMENT & SURFACE REFINEMENT DESIGN

## 1. Architecture Overview
- **New Core Module:** `crates/sculta-core/src/displace.rs` (exported via `pub mod displace;` in `crates/sculta-core/src/lib.rs`).
- **Design Principle:** Topology-preserving, deterministic, CPU-only native Rust operating directly on `PolyMesh.verts: Vec<Vec3>` and `PolyMesh.faces: Vec<Face>` with contiguous flat buffers and zero unnecessary full-mesh clones.
- **Preserved Existing APIs:** `smooth()` (shading-normal angle) and `deform()` (`bend`/`twist`/`taper`/`curve`/`lattice`) remain untouched.

## 2. Displacement Engine (`sculta-core::displace`)
All displacement fields evaluate a deterministic scalar `f64` offset along each vertex's area-weighted unit normal (fallback `(0,0,0)` for degenerate zero-area vertices):
1. **Gaussian Field (`GaussianField`):**
   - Parameters: `center: Vec3`, `radius: f64` (`> 0`), `amplitude: f64`, `falloff: f64` (`> 0`, default `2.0`).
   - Formula: `amplitude * exp(-falloff * (d / radius)^2)` for `d <= radius * 3.0` (smoothly clamped to `0.0` outside support or smoothstep-tapered at cutoff).
   - Supports composing multiple `GaussianField`s additively.
2. **Deterministic Procedural Noise (`NoiseField`):**
   - Seeded 3D gradient/value-lattice noise (`splitmix64` hash, quintic Hermite `6t^5 - 15t^4 + 10t^3` interpolation) — zero external dependencies, 100% deterministic across platforms.
   - Parameters: `seed: u64`, `frequency: f64` (`> 0`), `amplitude: f64`, `octaves: usize` (`1..=12`), `persistence: f64`, `lacunarity: f64`.
3. **Fracture-Oriented Voronoi Field (`VoronoiField`):**
   - Seeded 3D cellular Voronoi (`3x3x3` neighbor cell search) computing `F1` and `F2 - F1` edge distance.
   - Parameters: `seed: u64`, `scale: f64` (`> 0`), `depth: f64`, `irregularity: f64` (`0.0..=1.0`), `sharpness: f64` (`>= 0.0`; `0.0` = smooth, higher = sharp crease/fracture).
4. **Displacement Metrics (`DisplacementReport`):**
   - Returns `max_displacement: f64`, `rms_displacement: f64`, `bbox_before`, `bbox_after`, `degenerate_normals: usize`.

## 3. Geometric Surface Refinement
Distinct from shading-normal `smooth()`:
1. **Laplacian Smoothing (`smooth_geometry`):**
   - Contiguous CSR-style vertex-neighbor adjacency built in `O(V + F)` with reusable scratch `Vec<Vec3>`.
   - Parameters: `iterations: usize`, `lambda: f64` (`0.0..=1.0`), `preserve_boundaries: bool`, `feature_angle_deg: Option<f64>` (locks sharp-edge vertices whose incident face normals exceed `feature_angle_deg`).
2. **Taubin Smoothing (`taubin_smooth`):**
   - Alternating `(lambda, mu)` pass (`mu < -lambda`, e.g. `lambda = 0.5`, `mu = -0.53`) to remove high-frequency noise without volume shrinkage, with the same boundary and feature-angle protection.

## 4. Safety, Validation & Limits
- Empty mesh -> clean no-op / `Ok` with zero stats.
- Non-finite (`NaN`/`Inf`) parameters, `radius <= 0`, `frequency <= 0`, `scale <= 0`, `octaves == 0 || > 12`, `lambda` out of range -> explicit `Err(String)`.
- Configurable `max_vertices` / `AtomicBool` cancellation check support in core structs.
- `PolyMesh` certificates (`si_cert`, `manifold_cert`) are cleared automatically on vertex mutation; `strict: true` in MCP/CLI continues to validate `WT=ok NM=0`.

## 5. Sculta-Pipe & MCP Exposure
- `part | displace_gaussian(center=(x,y,z), radius=, amplitude=, falloff=2.0)`
- `part | displace_noise(seed=42, frequency=2.0, amplitude=0.05, octaves=4, persistence=0.5, lacunarity=2.0)`
- `part | displace_voronoi(seed=42, scale=3.0, depth=0.05, irregularity=0.8, sharpness=1.0)`
- `part | smooth_geometry(iterations=3, lambda=0.5, preserve_boundaries=true, feature_angle=45.0)`
- `part | taubin_smooth(iterations=5, lambda=0.5, mu=-0.53, preserve_boundaries=true, feature_angle=45.0)`
- Documented in `inspect(topic="deform")`.
