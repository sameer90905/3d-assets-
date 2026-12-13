use sculta_core::curves::{
    bezier_arc_length, bezier_curvature, bezier_derivative, bezier_endpoint_tangents,
    bezier_sample_at_arc_length, bezier_second_derivative, bezier_tangent, eval_bezier_3d,
    eval_bezier_adaptive_3d, eval_bezier_arc_length_3d, AdaptiveBezierConfig,
};
use sculta_core::math::Vec3;

#[test]
fn test_1_straight_line_bezier() {
    let ctrl = vec![Vec3::new(0.0, 0.0, 0.0), Vec3::new(10.0, 0.0, 0.0)];
    let pts = eval_bezier_adaptive_3d(&ctrl, AdaptiveBezierConfig::default()).unwrap();
    assert_eq!(pts.len(), 2, "straight line should not over-subdivide");
    assert!((pts[0] - ctrl[0]).len() < 1e-12);
    assert!((pts[1] - ctrl[1]).len() < 1e-12);
}

#[test]
fn test_2_simple_quadratic_curve() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(5.0, 10.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let pts = eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig {
            tolerance: 1e-2,
            min_segments: 2,
            max_segments: 128,
        },
    )
    .unwrap();
    assert!(pts.len() >= 3);
    assert!((pts[0] - ctrl[0]).len() < 1e-12);
    assert!((*pts.last().unwrap() - ctrl[2]).len() < 1e-12);
}

#[test]
fn test_3_cubic_curve() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.0, 10.0, 0.0),
        Vec3::new(10.0, 10.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let pts = eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig {
            tolerance: 1e-3,
            min_segments: 4,
            max_segments: 256,
        },
    )
    .unwrap();
    assert!(pts.len() > 5);
    assert!((pts[0] - ctrl[0]).len() < 1e-12);
    assert!((*pts.last().unwrap() - ctrl[3]).len() < 1e-12);
}

#[test]
fn test_4_complex_multi_control_point_curve() {
    let ctrl: Vec<Vec3> = (0..12)
        .map(|i| Vec3::new(i as f64, ((i as f64) * 0.7).sin() * 4.0, (i as f64) * 0.3))
        .collect();
    let pts = eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig {
            tolerance: 1e-2,
            min_segments: 4,
            max_segments: 256,
        },
    )
    .unwrap();
    assert!(pts.len() >= 5 && pts.len() <= 257);
    assert!((pts[0] - ctrl[0]).len() < 1e-12);
    assert!((*pts.last().unwrap() - *ctrl.last().unwrap()).len() < 1e-12);
}

#[test]
fn test_5_nearly_straight_curve_avoids_unnecessary_subdivisions() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(3.3, 0.0001, 0.0),
        Vec3::new(6.6, -0.0001, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let pts = eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig {
            tolerance: 1e-2,
            min_segments: 1,
            max_segments: 128,
        },
    )
    .unwrap();
    assert_eq!(pts.len(), 2, "nearly straight curve within tolerance should stay minimal");
}

#[test]
fn test_6_high_curvature_curve_subdivides_densely() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.0, 50.0, 0.0),
        Vec3::new(0.5, 50.0, 0.0),
        Vec3::new(0.5, 0.0, 0.0),
    ];
    let pts = eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig {
            tolerance: 1e-2,
            min_segments: 1,
            max_segments: 256,
        },
    )
    .unwrap();
    assert!(pts.len() >= 12, "high curvature should produce dense samples, got {}", pts.len());
}

#[test]
fn test_7_degenerate_control_points() {
    // Repeated start control point: P0 == P1
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(5.0, 5.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let t0 = bezier_tangent(&ctrl, 0.0).unwrap();
    assert!((t0.len() - 1.0).abs() < 1e-9);
    assert!(bezier_curvature(&ctrl, 0.0).unwrap().is_finite());

    // All coincident points -> tangent returns clean error
    let all_same = vec![Vec3::ZERO, Vec3::ZERO, Vec3::ZERO];
    assert!(bezier_tangent(&all_same, 0.5).is_err());
}

#[test]
fn test_8_endpoint_accuracy() {
    let p0 = Vec3::new(-3.25, 1.5, 7.75);
    let p3 = Vec3::new(12.125, -4.5, 0.25);
    let ctrl = vec![p0, Vec3::new(0.0, 8.0, 2.0), Vec3::new(8.0, -8.0, 4.0), p3];
    let pts = eval_bezier_adaptive_3d(&ctrl, AdaptiveBezierConfig::default()).unwrap();
    assert_eq!(pts[0], p0);
    assert_eq!(*pts.last().unwrap(), p3);
}

#[test]
fn test_9_tangent_and_derivative_correctness() {
    // Quadratic: B(t) = (1-t)^2*(0,0,0) + 2(1-t)t*(5,10,0) + t^2*(10,0,0)
    // B'(0) = 2*(P1 - P0) = (10, 20, 0), B'(0.5) = (10, 0, 0), B''(t) = (0, -40, 0)
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(5.0, 10.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let d1_0 = bezier_derivative(&ctrl, 0.0).unwrap();
    assert!((d1_0 - Vec3::new(10.0, 20.0, 0.0)).len() < 1e-9);
    let d1_mid = bezier_derivative(&ctrl, 0.5).unwrap();
    assert!((d1_mid - Vec3::new(10.0, 0.0, 0.0)).len() < 1e-9);
    let d2_mid = bezier_second_derivative(&ctrl, 0.5).unwrap();
    assert!((d2_mid - Vec3::new(0.0, -40.0, 0.0)).len() < 1e-9);

    let (t_start, t_end) = bezier_endpoint_tangents(&ctrl).unwrap();
    assert!((t_start - Vec3::new(10.0, 20.0, 0.0).normalized()).len() < 1e-9);
    assert!((t_end - Vec3::new(10.0, -20.0, 0.0).normalized()).len() < 1e-9);

    let kappa = bezier_curvature(&ctrl, 0.5).unwrap();
    // ||(10,0,0) x (0,-40,0)|| / 10^3 = 400 / 1000 = 0.4
    assert!((kappa - 0.4).abs() < 1e-9);
}

#[test]
fn test_10_arc_length_sampling_consistency() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.0, 10.0, 0.0),
        Vec3::new(10.0, 10.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let len = bezier_arc_length(&ctrl, 256).unwrap();
    assert!(len > 15.0 && len < 25.0);

    let mid = bezier_sample_at_arc_length(&ctrl, len * 0.5, 256).unwrap();
    assert!((mid.x - 5.0).abs() < 0.05);

    let uniform = eval_bezier_arc_length_3d(&ctrl, 16, 256).unwrap();
    assert_eq!(uniform.len(), 17);
    let seg_lens: Vec<f64> = uniform.windows(2).map(|w| (w[1] - w[0]).len()).collect();
    let avg = seg_lens.iter().sum::<f64>() / (seg_lens.len() as f64);
    for l in seg_lens {
        assert!((l - avg).abs() / avg < 0.05, "segment length {l} deviated from avg {avg}");
    }
}

#[test]
fn test_11_invalid_parameter_handling() {
    let ctrl = vec![Vec3::ZERO, Vec3::new(1.0, 0.0, 0.0)];
    assert!(eval_bezier_adaptive_3d(&[Vec3::ZERO], AdaptiveBezierConfig::default()).is_err());
    assert!(eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig { tolerance: 0.0, min_segments: 1, max_segments: 16 }
    ).is_err());
    assert!(eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig { tolerance: f64::NAN, min_segments: 1, max_segments: 16 }
    ).is_err());
    assert!(eval_bezier_adaptive_3d(
        &ctrl,
        AdaptiveBezierConfig { tolerance: 1e-3, min_segments: 10, max_segments: 4 }
    ).is_err());
    assert!(bezier_derivative(&ctrl, -0.1).is_err());
    assert!(bezier_derivative(&ctrl, 1.1).is_err());
    assert!(bezier_arc_length(&ctrl, 1).is_err());
}

#[test]
fn test_12_existing_bezier_regression() {
    let ctrl = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(5.0, 5.0, 0.0),
        Vec3::new(10.0, 0.0, 0.0),
    ];
    let pts = eval_bezier_3d(&ctrl, 24).unwrap();
    assert_eq!(pts.len(), 25);
    assert_eq!(pts[0], ctrl[0]);
    assert_eq!(pts[24], ctrl[2]);
}

#[test]
fn bench_uniform_vs_adaptive_vs_arc_length() {
    use std::time::Instant;
    let iters = 10_000;

    let straight = vec![Vec3::new(0.0, 0.0, 0.0), Vec3::new(10.0, 0.0001, 0.0), Vec3::new(20.0, 0.0, 0.0)];
    let curved = vec![
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.0, 20.0, 0.0),
        Vec3::new(20.0, 20.0, 0.0),
        Vec3::new(20.0, 0.0, 0.0),
    ];

    let t0 = Instant::now();
    let mut u_segs = 0;
    for _ in 0..iters {
        let p = eval_bezier_3d(&straight, 24).unwrap();
        u_segs = p.len() - 1;
    }
    let dt_u = t0.elapsed();

    let t1 = Instant::now();
    let mut a_straight_segs = 0;
    for _ in 0..iters {
        let p = eval_bezier_adaptive_3d(&straight, AdaptiveBezierConfig::default()).unwrap();
        a_straight_segs = p.len() - 1;
    }
    let dt_a_straight = t1.elapsed();

    let t2 = Instant::now();
    let mut a_curved_segs = 0;
    for _ in 0..iters {
        let p = eval_bezier_adaptive_3d(&curved, AdaptiveBezierConfig::default()).unwrap();
        a_curved_segs = p.len() - 1;
    }
    let dt_a_curved = t2.elapsed();

    let t3 = Instant::now();
    let mut arc_segs = 0;
    for _ in 0..iters {
        let p = eval_bezier_arc_length_3d(&curved, 24, 128).unwrap();
        arc_segs = p.len() - 1;
    }
    let dt_arc = t3.elapsed();

    println!(
        "BENCH ({iters} iters): uniform(24)={:?} segs={u_segs} | adaptive_straight={:?} segs={a_straight_segs} | adaptive_curved={:?} segs={a_curved_segs} | arc_length(24,128)={:?} segs={arc_segs}",
        dt_u, dt_a_straight, dt_a_curved, dt_arc
    );
}
