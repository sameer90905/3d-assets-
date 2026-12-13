# ANANDARA — CHARACTER 001: MALE ADVENTURER
## Stage 1: Reference Analysis & Modelling Specification

**Target Height:** `178 cm` (`1780 mm`)  
**Proportions:** `7.8 Heads` (`1 Head = 22.82 cm`)  
**Style:** Anime-inspired realistic game-ready anatomy  
**Target Engine:** Unreal Engine 5.5 (UE5 Mannequin-compatible skeleton)

---

## 1. Vertical Landmark Proportions (from Reference)
- **0.0 H – 1.0 H (`178.0 – 155.2 cm`):** Head & dark layered hair (`#2B2B34`)
- **1.0 H – 2.0 H (`155.2 – 132.4 cm`):** Neck, clavicles, shoulder armor, upper chest, cape clasp & 4-point gold chest emblem
- **2.0 H – 3.0 H (`132.4 – 109.5 cm`):** Torso, inner cream jacket (`#E8E2D6`), dark outer coat (`#3A3F57` / `#2B2B34`), leather belt & pouches (`#9A7B5A`)
- **3.0 H – 5.5 H (`109.5 – 52.5 cm`):** Pelvis, coat tails, baggy dark pants, thighs, knees
- **5.5 H – 7.8 H (`52.5 – 0.0 cm`):** Lower legs, knee/shin-high dark boots with gold trim, feet

---

## 2. Modular Component Breakdown (21 Logical Parts)
1. `head` — Anime-stylized oval cranium, defined jawline, nose bridge, ears
2. `eyes_face` — Eyeballs, irises (blue-violet `#6A7FC7`), eyelids, brows
3. `hair_base` — Cranial hair cap (`#2B2B34`)
4. `hair_clumps` — Bézier-swept tapered hair locks (bangs, side locks, back spikes)
5. `neck` — Cylindrical lofted neck with sternocleidomastoid taper
6. `torso` — Ribcage, pectorals, abdominal taper
7. `upper_arms_l` / `upper_arms_r` — Deltoid-to-bicep lofted tubes
8. `forearms_l` / `forearms_r` — Elbow-to-wrist tapered limbs
9. `hands_fingers` — Palms + articulated thumb & 4 fingers per hand
10. `pelvis` — Hip block with gluteal/iliac contour
11. `thighs_l` / `thighs_r` — Tapered leg lofts
12. `lower_legs_l` / `lower_legs_r` — Calf-to-ankle lofts
13. `feet_l` / `feet_r` — Foot base & toe box
14. `inner_jacket` — Cream/off-white collared shirt/tunic (`#E8E2D6`) with thickness
15. `outer_coat` — Dark navy/charcoal coat (`#3A3F57`) with gold trim (`#D4AF37`) and split tails
16. `cape` — Asymmetric crimson/burgundy cape (`#8B1E2D`) with gold fleur-de-lis/cross emblem on back (separate mesh for cloth sim)
17. `shoulder_armor` — Layered dark-steel & gold-trimmed pauldrons (especially prominent on right/left shoulders per turnaround)
18. `belt_pouches` — Wide leather waist belt (`#9A7B5A`), gold buckle, side pouches, and hanging straps
19. `gloves` — Fingerless/armored leather gloves (`#9A7B5A` / `#2B2B34`) with gold cuff trim
20. `boots` — Knee-high dark leather boots with gold trim & sole tread
21. `emblem_ornaments` — 4-point gold chest star clasp, tassels, and blue gem accents (`#6A7FC7`)

---

## 3. Color Palette & PBR Materials (Reference)
| Material | Hex | Role |
|---|---|---|
| Hair / Dark | `#2B2B34` | Hair, gloves, coat accents |
| Cloth / Base | `#E8E2D6` | Inner jacket / shirt |
| Cape / Accent | `#8B1E2D` | Asymmetric cape & tassels |
| Gold / Trim | `#D4AF37` | Armor trim, buckle, emblem, boot/coat trim |
| Pants / Secondary | `#3A3F57` | Baggy pants, outer coat |
| Leather | `#9A7B5A` | Belt, pouches, straps |
| Skin | `#D9B79E` | Face, neck, hands |
| Gem / Accent | `#6A7FC7` | Eyes, ornamental gems |

---

## 4. Polygon Budget & Rigging Plan
- **LOD0:** ~35,000 tris | **LOD1:** ~18,000 tris | **LOD2:** ~9,000 tris | **LOD3:** ~4,000 tris
- **UVs:** `unwrap(angle=45, margin=0.01)` per modular component, non-overlapping.
- **Rig:** UE5.5 Mannequin-compatible hierarchy (`root`, `pelvis`, `spine_01..03`, `neck_01`, `head`, `clavicle_l/r`, `upperarm_l/r`, `lowerarm_l/r`, `hand_l/r`, fingers, `thigh_l/r`, `calf_l/r`, `foot_l/r`, `ball_l/r`), with `cape` kept separate for cloth simulation.
