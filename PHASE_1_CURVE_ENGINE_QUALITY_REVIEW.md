# ANANDARA — PHASE 1 CURVE ENGINE QUALITY REVIEW

**Branch:** `anandara-geometry-upgrade`  
**Reviewer:** Senior Rust Geometry Engineer (Independent Quality Gate)  
**Overall Gate Status:** **PASS (with 1 NEEDS IMPROVEMENT item for live MCP binary rebuild/restart)**

---

## 1. Mathematical Accuracy — **PASS**

- **First & Second Derivatives:** `bezier_derivative` and `bezier_second_derivative` use exact hodograph differencing ($n \cdot \Delta P_i$ and $n(n-1) \cdot \Delta^2 P_i$) and De Casteljau evaluation for arbitrary supported control-point counts (`2..=64`). Verified analytically against quadratic $B'(0)$, $B'(0.5)$, and $B''(0.5)$ in `test_9_tangent_and_derivative_correctness`.
- **Tangent Normalization & Degenerate Cases:** `bezier_tangent` normalizes $B'(t)$ when $\|B'(t)\| > 10^{-12}$ and safely falls back to control-polygon differences at endpoints or central finite differences in the interior; all-coincident control points return a clean `Err`.
- **Curvature:** `bezier_curvature` computes $\kappa(t) = \|B'(t) \times B''(t)\| / \|B'(t)\|^3$ and returns `0.0` when speed $\le 10^{-12}$. Verified against $\kappa(0.5) = 0.4$ in `test_9`.
- **Endpoint Preservation:** `eval_bezier_adaptive_3d` and `eval_bezier_arc_length_3d` preserve exact `ctrl[0]` and `ctrl[n - 1]`.
- **Arc-Length Integration & Uniformity:** `bezier_arc_length`, `bezier_sample_at_arc_length`, and `eval_bezier_arc_length_3d` produce uniform chordal spacing within `< 5%` of mean segment length (`test_10`).

---

## 2. Adaptive Sampling — **PASS**

- Verified across straight lines (`2` pts), quadratic, cubic, 12-point curves, nearly straight curves (`2` pts, avoiding unnecessary subdivisions), high-curvature curves (`>= 12` pts), and degenerate control points.
- **Note on `max_segments` Saturation:** When `max_segments` is reached before `tolerance` is satisfied, `eval_bezier_adaptive_3d` stops subdividing at `max_segments` without returning an error. Callers requiring strict tolerance enforcement should check `pts.len() - 1 < max_segments`.

---

## 3. Sculta-Pipe and MCP — **NEEDS IMPROVEMENT**

- **Code & Spec:** `crates/sculta-lang/src/pipeline.rs` and `crates/sculta-lang/src/lib.rs` implement the extended `bezier(...)` kwargs, `bezier_tangent`, `bezier_length`, and updated `spec_topic("curves")`, passing `sculta-lang` validation (`37/37`).
- **Live MCP Check (`inspect(topic="curves")`):** Returned the **pre-Phase-1** spec (`bezier([(x,y,z),...], segs=24)`), because the running `D:\ANANDARA_ENGINE\sculta\target\release\sculta-mcp.exe` (PID `72652`) was compiled before Phase 1 edits and has not been rebuilt/restarted.

---

## 4. Regression — **PASS**

| Suite | Result | Notes |
|---|---|---|
| `sculta-core` (`--test bezier_phase1`) | **12 / 12 PASS** | All Phase 1 curve tests pass |
| `sculta-core` (`--lib`) | **57 PASS, 1 FAIL** | Pre-existing Windows-path failure: `fs_roots::tests::mcp_root_args_reject_unknown_flags` (`--root '/tmp' is not a folder`) |
| `sculta-lang` (`--test validation`) | **37 / 37 PASS** | No regressions |
| `sculta-mcp` (unit + `root_args`) | **21 / 21 + 2 / 2 PASS** | No regressions |

---

## 5. Performance — **PASS**

Measured in `--release` (`10,000` iterations):

| Mode | Total Time (10k iters) | Per-Call | Segments |
|---|---|---|---|
| `eval_bezier_3d` (uniform, `segs=24`) | `6.4972 ms` | `0.65 µs` | `24` |
| `eval_bezier_adaptive_3d` (nearly straight, `tol=1e-3`) | `1.0119 ms` | `0.10 µs` | `1` |
| `eval_bezier_adaptive_3d` (high-curvature cubic, `tol=1e-3`) | `151.673 ms` | `15.17 µs` | `128` |
| `eval_bezier_arc_length_3d` (`segs=24, samples=128`) | `36.3389 ms` | `3.63 µs` | `24` |

---

## Recommendation
**Approve Phase 1** and, before Phase 2 live MCP testing, rebuild `sculta-mcp.exe` (`cargo build --release --bin sculta-mcp`) and restart Antigravity's `sculta` MCP server so the live host picks up the Phase 1 `sculta-lang` curve extensions.
