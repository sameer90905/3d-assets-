# Sculta Baseline Capability Inventory (`ad920b89`)

Classification key:
- **A**: Already implemented (Rust + Sculta-Pipe + MCP)
- **B**: Partially implemented
- **C**: Missing
- **D**: Implemented in Rust, unavailable through Sculta-Pipe
- **E**: Implemented in Rust, unavailable through MCP
- **F**: Available only through external tools (e.g. Blender 5.2.1)

## 1. Geometry
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Bézier curves | **A** | `crates/sculta-core/src/curves.rs`, `crates/sculta-lang/src/pipeline.rs` | `bezier(...)` exposed; uniform/basic sampling in upstream baseline |
| Adaptive Bézier | **C** | `crates/sculta-core/src/curves.rs` | Not present in unchanged upstream `ad920b89` |
| NURBS curves | **A** | `crates/sculta-core/src/curves.rs`, `crates/sculta-lang/src/pipeline.rs` | `nurbs(...)` exposed in Sculta-Pipe |
| NURBS surfaces & Coons patches | **D / E** | `crates/sculta-cad/src/nurbs.rs` (`cad_pipeline.rs` test) | Implemented in `sculta-cad`, not exposed in `sculta-core` / Sculta-Pipe / MCP |
| Sweeps and lofts | **A** | `crates/sculta-core/src/ops.rs`, `primitives.rs`, `sculta-lang` | `loft(...)`, `sweep(...)`, `tube(...)`, `arc_tube(...)` |
| Subdivision | **A** | `crates/sculta-core/src/ops.rs`, `spec.txt` | `subsurf(levels=1, crease=false)` |
| Surface refinement / Displacement | **C** | — | No procedural noise/texture/heightmap displacement in `sculta-core` |
| Remeshing | **B / A** | `crates/sculta-core/src/remesh.rs`, `spec.txt` | `remesh`, `bisect` exist; no quad-dominant / QuadriFlow / multi-res sculpt remesh |
| Boolean operations | **A** | `crates/sculta-core/src/boolean.rs`, `boolean/boxes.rs` | `add`, `cut`/`sub`/`diff`, `intersect` with strict manifold checks |

## 2. Sculpting
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Brush-based deformation | **C** | — | Headless CAD/pipe engine; no interactive or spatial brush engine |
| Inflate / deflate | **C** | — | Only `solidify(t, offset)` (`crates/sculta-core/src/deform.rs`) |
| Smooth / flatten | **B** | `crates/sculta-core/src/ops.rs` | `smooth(angle=)` / `flat()` adjust shading normals, not sculpted vertex positions |
| Crease / pinch / masks / symmetry | **C** | — | `mirror(x|y|z)` is geometric mirror; no sculpt masks/crease/pinch |
| Multi-resolution | **C** | — | No multi-res subdivision hierarchy |

## 3. Topology
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Quad remeshing / Edge-flow control | **C** | — | Triangle-based polyhedral representation (`PolyMesh` in `mesh.rs`) |
| Adaptive topology / Feature preservation | **B** | `crates/sculta-core/src/remesh.rs`, `ops.rs` | `decimate` (QEM) preserves silhouette; no anisotropy/joint-loop edge flow |
| Mesh repair & Manifold validation | **A** | `crates/sculta-core/src/invariants.rs`, `mesh.rs` | `WT=ok NM=0 B=0 g=0`, `strict: true` rollback in `sculta-mcp` |

## 4. UV
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Unwrapping & Island packing | **A** | `crates/sculta-core/src/uv.rs`, `uv_policy.rs` | `unwrap(...)`, `uv(...)`, deterministic `int4` UV split policy |
| Distortion / Texel density / Overlap | **B** | `crates/sculta-core/src/uv.rs` | Basic UV generation; no full texel-density or overlap/stretch QA report |

## 5. PBR
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Base colour / Metallic-roughness / Emissive | **A** | `crates/sculta-core/src/export.rs`, `spec.txt` | Scalar PBR via `mat(name, color=, metallic=, roughness=, emissive=, alpha=, transmission=)` + `vcolor` |
| Image-based PBR textures (albedo/normal/roughness/AO) | **C / F** | `crates/sculta-core/src/export.rs` | No procedural or baked image texture maps in core; handled externally (Blender) |
| Tangents | **A** | `crates/sculta-core/src/uv.rs`, `spec.txt` | `tangents` exposed in `uv` topic |

## 6. High-Poly & Baking
| Capability | Class | Source / Location | Notes |
| --- | --- | --- | --- |
| Adaptive subdivision / High-poly sculpt | **C / F** | — | Uniform `subsurf` only; high-poly voxel/displacement done in Blender |
| Projection / Normal / AO baking | **C / F** | — | No raycast texture baker in `sculta-core`; handled in Blender Cycles |
| LOD generation | **A** | `crates/sculta-core/src/ops.rs` | `decimate(...)` / `lod(...)` supported in Sculta-Pipe |
