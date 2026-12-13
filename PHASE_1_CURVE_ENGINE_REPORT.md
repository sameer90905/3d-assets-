# ANANDARA — PHASE 1: ADVANCED CURVE ENGINE REPORT

**Branch:** `anandara-geometry-upgrade`  
**Repository:** `D:\ANANDARA_ENGINE\sculta`  
**Status:** Phase 1 Complete (Stopped for approval before Phase 2)

---

## 1. Implementation Changes

### `crates/sculta-core/src/curves.rs`
- **Adaptive Curvature-Aware Sampling:**
  - Added `AdaptiveBezierConfig { tolerance, min_segments, max_segments }` and `eval_bezier_adaptive_3d(ctrl, cfg)`.
  - Uses recursive De Casteljau midpoint subdivision with chord-deviation flatness testing (`max_chord_deviation`), preserving exact endpoints, avoiding unnecessary subdivisions on nearly straight sections, and validating finite control points and bounds.
- **Derivative, Tangent & Curvature Evaluation:**
  - `bezier_derivative(ctrl, t)` (first derivative $B'(t)$)
  - `bezier_second_derivative(ctrl, t)` (second derivative $B''(t)$)
  - `bezier_tangent(ctrl, t)` (unit tangent with safe fallback for degenerate/repeated control points)
  - `bezier_endpoint_tangents(ctrl)`
  - `bezier_curvature(ctrl, t)` ($\kappa(t) = \|B'(t) \times B''(t)\| / \|B'(t)\|^3$, returning `0.0` on degenerate speed)
- **Arc-Length Parameterization:**
  - `bezier_arc_length(ctrl, samples)`
  - `bezier_sample_at_arc_length(ctrl, distance, samples)`
  - `eval_bezier_arc_length_3d(ctrl, segs, samples)` (approximately uniform distance sampling)

### `crates/sculta-lang/src/pipeline.rs` & `crates/sculta-lang/src/lib.rs`
- Extended `bezier(...)` backward-compatibly with optional keyword arguments:
  - `tol` / `tolerance`, `min_segs` / `min_segments`, `max_segs` / `max_segments`
  - `arc_length` / `uniform_arc`, `precision` / `arc_samples`
- Added `bezier_tangent(pts, t=0.0)` and `bezier_length(pts, samples=128)` to Sculta-Pipe.
- Updated `spec_topic("curves")` and `topic_usage_hint("bezier")` (exposed via MCP `inspect(topic="curves")`).

---

## 2. AI-Agent Sculta-Pipe Usage Examples

```sculta
# 1. Adaptive curvature-aware Bezier path (minimal segments on straight runs)
path = bezier([(0,0,0), (0,20,0), (20,20,0), (20,0,0)], tol=0.001, min_segs=4, max_segs=128)
pipe = tube(path, r=1.5)

# 2. Uniform arc-length Bezier sampling
even_path = bezier([(0,0,0), (0,15,0), (20,0,0)], segs=24, arc_length=true, precision=128)

# 3. Query endpoint tangent and total curve length
t0 = bezier_tangent([(0,0,0), (5,10,0), (10,0,0)], t=0.0)
len = bezier_length([(0,0,0), (5,10,0), (10,0,0)], samples=128)
```

---

## 3. Automated Tests & Workspace Results

- **`crates/sculta-core/tests/bezier_phase1.rs`:** **12 / 12 passed** (straight-line, quadratic, cubic, multi-control-point, nearly straight, high-curvature, degenerate control points, endpoint accuracy, tangent/derivative/curvature, arc-length consistency, invalid parameter handling, existing `eval_bezier_3d` regression).
- **`sculta-lang` (`--test validation`):** **37 / 37 passed**.
- **`sculta-mcp` (unit + `root_args`):** **21 / 21** and **2 / 2 passed**.
- **Pre-existing upstream failure (unrelated to curves):** `sculta-core` `fs_roots::tests::mcp_root_args_reject_unknown_flags` fails on Windows (`--root '/tmp' is not a folder`).

---

## 4. Release Performance Benchmarks (`10,000` iterations)

Command: `cargo test --release -p sculta-core --test bezier_phase1 bench_ -- --nocapture`

| Mode | Total Time (10k iters) | Per-Call Latency | Output Segments |
|---|---|---|---|
| `eval_bezier_3d` (uniform, `segs=24`) | `6.4972 ms` | `0.65 µs` | `24` |
| `eval_bezier_adaptive_3d` (nearly straight, `tol=1e-3`) | `1.0119 ms` | `0.10 µs` | `1` |
| `eval_bezier_adaptive_3d` (high-curvature cubic, `tol=1e-3`) | `151.673 ms` | `15.17 µs` | `128` |
| `eval_bezier_arc_length_3d` (`segs=24, samples=128`) | `36.3389 ms` | `3.63 µs` | `24` |
