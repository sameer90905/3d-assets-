# ANANDARA — CHARACTER 001: STAGE 4.1 REPORT
## Hair Base Component

**Blender Version:** `Blender 5.2.1 LTS`  
**Status:** **COMPLETE — Awaiting Approval for Next Component**

---

## 1. Component Structure & Metrics (5 Watertight Parts, `WT=ok NM=0 B=0 g=0`)

| Part | Vertices | Faces | Description |
|---|---:|---:|---|
| `hair_cap` | 282 | 280 | Skull-conforming base cap (`z = 1660..1796 mm`) |
| `hair_bangs` | 360 | 330 | 5 asymmetric Bézier-swept front fringe strands |
| `hair_side_l` | 216 | 198 | 3 Bézier-swept left side locks |
| `hair_side_r` | 216 | 198 | 3 Bézier-swept right side locks |
| `hair_back` | 360 | 330 | 5 Bézier-swept rear nape strands |

- **Blender Imported Hair Totals:** `2,744` vertices, `2,800` faces (`2,800` triangles).
- **UVs:** `unwrap(angle=45, margin=0.01)` (`stretch <= 1.014`, `inv = 0`).
- **Independence:** Exported separately in `char001_hair_base.glb`; `char001_stage3_2_final.glb` preserved untouched.

---

## 2. Deliverables
- **Hair GLB:** `D:\ANANDARA_ENGINE\char001_hair_base.glb` (`154,644` bytes, `5` parts)
- **Blender Project:** `D:\ANANDARA_ENGINE\char001_hair_base.blend`
- **QA Renders (`800×800`):** `char001_hair_front.png`, `back.png`, `left.png`, `right.png`, `three_quarter.png`, `top.png`, `wireframe.png`, `attachment_closeup.png`
