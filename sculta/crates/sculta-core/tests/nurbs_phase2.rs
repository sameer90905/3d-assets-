use sculta_core::curves::{
    eval_nurbs_3d_with_knots, nurbs_continuity, nurbs_derivative, nurbs_insert_knot, nurbs_tangent,
};
use sculta_core::math::Vec3;
use sculta_core::nurbs::{NurbsSurface, NurbsTessOptions};

#[test]
fn test_1_custom_knot_nurbs_curve_and_rational_quarter_circle() {
    let w = std::f64::consts::FRAC_1_SQRT_2;
    let ctrl = vec![
        Vec3::new(1.0, 0.0, 0.0),
        Vec3::new(1.0, 1.0, 0.0),
        Vec3::new(0.0, 1.0, 0.0),
    ];
    let weights = vec![1.0, w, 1.0];
    let knots = vec![0.0, 0.0, 0.0, 1.0, 1.0, 1.0];
    let pts = eval_nurbs_3d_with_knots(&ctrl, Some(&weights), &knots, 2, 32).unwrap();
    assert_eq!(pts.len(), 33);
    for p in &pts {
        assert!((p.len() - 1.0).abs() < 1e-9, "quarter circle radius deviated: {}", p.len());
    }
    assert!((pts[0] - ctrl[0]).len() < 1e-12);
    assert!((pts[32] - ctrl[2]).len() < 1e-9);
}

#[test]
fn test_2_nurbs_curve_derivative_and_tangent() {
    let w = std::f64::consts::FRAC_1_SQRT_2;
    let ctrl = vec![
        Vec3::new(1.0, 0.0, 0.0),
        Vec3::new(1.0, 1.0, 0.0),
        Vec3::new(0.0, 1.0, 0.0),
    ];
    let weights = vec![1.0, w, 1.0];
    let knots = vec![0.0, 0.0, 0.0, 1.0, 1.0, 1.0];
    let t0 = nurbs_tangent(&ctrl, Some(&weights), &knots, 2, 0.0).unwrap();
    assert!((t0 - Vec3::new(0.0, 1.0, 0.0)).len() < 1e-9);
    let t1 = nurbs_tangent(&ctrl, Some(&weights), &knots, 2, 1.0).unwrap();
    assert!((t1 - Vec3::new(-1.0, 0.0, 0.0)).len() < 1e-9);
    let d_mid = nurbs_derivative(&ctrl, Some(&weights), &knots, 2, 0.5).unwrap();
    assert!(d_mid.len() > 0.0);
}

#[test]
fn test_3_nurbs_curve_knot_insertion_invariance() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(1.0, 2.0, 0.0),
        Vec3::new(3.0, 2.0, 0.0),
        Vec3::new(4.0, 0.0, 0.0),
    ];
    let weights = vec![1.0, 1.5, 0.8, 1.0];
    let knots = vec![0.0, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 1.0];
    let orig = eval_nurbs_3d_with_knots(&ctrl, Some(&weights), &knots, 3, 32).unwrap();
    let (c2, w2, k2) = nurbs_insert_knot(&ctrl, Some(&weights), &knots, 3, 0.35).unwrap();
    let refined = eval_nurbs_3d_with_knots(&c2, Some(&w2), &k2, 3, 32).unwrap();
    for (a, b) in orig.iter().zip(refined.iter()) {
        assert!((*a - *b).len() < 1e-9, "knot insertion altered curve: {a:?} vs {b:?}");
    }
}

#[test]
fn test_4_nurbs_continuity_analysis() {
    // Degree 3: interior knot 0.5 with mult=1 -> C^2; 0.75 with mult=2 -> C^1; 0.9 with mult=3 -> C^0
    let knots = vec![0.0, 0.0, 0.0, 0.0, 0.5, 0.75, 0.75, 0.9, 0.9, 0.9, 1.0, 1.0, 1.0, 1.0];
    let cont = nurbs_continuity(&knots, 3).unwrap();
    assert_eq!(cont, vec![(0.5, 2), (0.75, 1), (0.9, 0)]);
}

#[test]
fn test_5_nurbs_surface_second_partials_and_knot_insertion() {
    let grid = vec![
        vec![Vec3::new(0.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 0.5), Vec3::new(0.0, 2.0, 0.0)],
        vec![Vec3::new(1.0, 0.0, 0.5), Vec3::new(1.0, 1.0, 1.5), Vec3::new(1.0, 2.0, 0.5)],
        vec![Vec3::new(2.0, 0.0, 0.0), Vec3::new(2.0, 1.0, 0.5), Vec3::new(2.0, 2.0, 0.0)],
    ];
    let surf = NurbsSurface::clamped_uniform(2, 2, grid, None).unwrap();
    let (p, du, dv, suu, suv, svv) = surf.eval_point_and_second_partials(0.5, 0.5);
    assert!(p.z > 0.0);
    assert!(du.len() > 0.0 && dv.len() > 0.0);
    assert!(suu.len().is_finite() && suv.len().is_finite() && svv.len().is_finite());

    let surf_u = surf.insert_knot_u(0.4).unwrap();
    let surf_uv = surf_u.insert_knot_v(0.6).unwrap();
    let p2 = surf_uv.eval_point(0.5, 0.5);
    assert!((p - p2).len() < 1e-9, "surface knot insertion altered point: {p:?} vs {p2:?}");

    let mesh = surf_uv.tessellate(NurbsTessOptions { u_segs: 8, v_segs: 8, op_id: 1 }).unwrap();
    assert_eq!(mesh.faces.len(), 64);
}

#[test]
fn test_6_nurbs_invalid_inputs() {
    let ctrl = vec![Vec3::ZERO, Vec3::new(1.0, 0.0, 0.0), Vec3::new(2.0, 0.0, 0.0)];
    assert!(eval_nurbs_3d_with_knots(&ctrl, None, &[0.0, 1.0], 2, 8).is_err());
    assert!(eval_nurbs_3d_with_knots(&ctrl, Some(&[1.0, 0.0, 1.0]), &[0.0, 0.0, 0.0, 1.0, 1.0, 1.0], 2, 8).is_err());
    assert!(nurbs_insert_knot(&ctrl, None, &[0.0, 0.0, 0.0, 1.0, 1.0, 1.0], 2, 1.5).is_err());
}

#[test]
fn bench_nurbs_surface_eval_and_tessellate() {
    use std::time::Instant;
    let grid = vec![
        vec![Vec3::new(0.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 0.5), Vec3::new(0.0, 2.0, 0.0)],
        vec![Vec3::new(1.0, 0.0, 0.5), Vec3::new(1.0, 1.0, 1.5), Vec3::new(1.0, 2.0, 0.5)],
        vec![Vec3::new(2.0, 0.0, 0.0), Vec3::new(2.0, 1.0, 0.5), Vec3::new(2.0, 2.0, 0.0)],
    ];
    let surf = NurbsSurface::clamped_uniform(2, 2, grid, None).unwrap();
    let t0 = Instant::now();
    for _ in 0..1000 {
        let _ = surf.eval_point(0.5, 0.5);
    }
    let dt_eval = t0.elapsed();
    let t1 = Instant::now();
    let m = surf.tessellate(NurbsTessOptions { u_segs: 24, v_segs: 24, op_id: 1 }).unwrap();
    let dt_tess = t1.elapsed();
    println!("NURBS_BENCH: eval_point(1000x)={:?} | tessellate(24x24, {} faces)={:?}", dt_eval, m.faces.len(), dt_tess);
}
