# ANANDARA — PHASE 2 LIVE MCP ACCEPTANCE REPORT

**Branch:** `anandara-geometry-upgrade`  
**Repository:** `D:\ANANDARA_ENGINE\sculta`  
**Decision:** **ACCEPTED**

---

## 1. Build & Reload Evidence
- Rebuilt `D:\ANANDARA_ENGINE\sculta\target\release\sculta-mcp.exe` (`cargo build --release --bin sculta-mcp`, `Finished release profile [optimized] target(s) in 30.17s`).
- Restarted Antigravity IDE; `sculta` MCP server reconnected with the updated binary.

---

## 2. Live MCP `inspect(topic="curves")`
Returned the updated Phase 2 specification:
- `nurbs([(x,y,z),...], degree=3, segs=32, weights=, knots=)`
- `nurbs_surface(grid, degree_u=3, degree_v=3, u_segs=24, v_segs=24, weights=, knots_u=, knots_v=)`
- `coons_patch(u0, u1, v0, v1, u_segs=24, v_segs=24)`

---

## 3. Live MCP `eval` Geometry & Error Tests

### A. Valid Geometry (`eval`, `strict: true`)
```sculta
units("mm")
arc = nurbs([(10,0,0), (10,10,0), (0,10,0)], degree=2, segs=24, weights=[1, 0.70710678, 1], knots=[0,0,0,1,1,1])
arc_tube = tube(arc, r=1.0)
grid = [
  [(0,0,0), (0,10,2), (0,20,0)],
  [(10,0,2), (10,10,6), (10,20,2)],
  [(20,0,0), (20,10,2), (20,20,0)]
]
surf_solid = nurbs_surface(grid, degree_u=2, degree_v=2, u_segs=16, v_segs=16) | solidify(1.0)
patch_solid = coons_patch([(0,30,0), (20,30,0)], [(0,50,0), (20,50,0)], [(0,30,0), (0,50,0)], [(20,30,0), (20,50,0)], u_segs=12, v_segs=12) | solidify(1.0)
```
**Output (`15.87 ms`, `parts=3`, `unit=mm`):**
- `arc_tube`: `V=300 F=290 WT=ok NM=0 B=0 g=0 vol=47.115 bbox=[-0.03,-0.03,-1.00]..[11.00,11.00,1.00]`
- `patch_solid`: `V=338 F=336 WT=ok NM=0 B=0 g=0 vol=400.000 bbox=[0.00,30.00,0.00]..[20.00,50.00,1.00]`
- `surf_solid`: `V=578 F=576 WT=ok NM=0 B=0 g=0 vol=399.734 bbox=[0.00,0.00,-0.96]..[20.00,20.00,2.50]`

### B. Invalid Input (`eval`, `strict: true`)
```sculta
bad = nurbs([(0,0,0), (1,0,0), (2,0,0)], degree=2, knots=[0, 1])
```
**Output:** `ERR: line 1: nurbs(): nurbs knot vector length 2 != n (3) + degree (2) + 1` (safely rejected).

---

## 4. Final Acceptance Decision
**PASS / ACCEPTED** — All Phase 2 NURBS curve, rational weight, NURBS surface, Coons patch, tessellation, and invalid-input checks passed against the live rebuilt `sculta-mcp.exe` server. Stopped before Phase 3.
