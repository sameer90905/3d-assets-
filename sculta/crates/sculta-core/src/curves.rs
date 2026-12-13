//! Curves & 2D Sketch Extrusion with Holes:
//! - Bezier & clamped uniform B-Spline / NURBS 3D curve evaluators (Cox-de Boor)
//! - 2D polygon extrusion with arbitrary inner holes (mutual-visibility bridge + ear-clipping)
//! - Variable-scale & twist 3D rail sweep (`make_sweep_advanced`)

use crate::analytic::{AnalyticSurface, SurfaceRef};
use crate::math::Vec3;
use crate::mesh::PolyMesh;
use smallvec::{smallvec, SmallVec};

/// Evaluate a single point on a Bezier curve at parameter `t` in `[0, 1]` using De Casteljau.
pub fn eval_bezier_point(ctrl: &[Vec3], t: f64, work: &mut Vec<Vec3>) -> Vec3 {
    work.clear();
    work.extend_from_slice(ctrl);
    let mut n = work.len();
    while n > 1 {
        for j in 0..(n - 1) {
            work[j] = work[j] * (1.0 - t) + work[j + 1] * t;
        }
        n -= 1;
    }
    work[0]
}

fn validate_bezier_ctrl(ctrl: &[Vec3]) -> Result<(), String> {
    if ctrl.len() < 2 {
        return Err("bezier requires at least 2 control points".into());
    }
    if ctrl.len() > 64 {
        return Err("bezier exceeds 64 control points".into());
    }
    for (i, p) in ctrl.iter().enumerate() {
        if !p.x.is_finite() || !p.y.is_finite() || !p.z.is_finite() {
            return Err(format!("bezier control point {i} has non-finite coordinates"));
        }
    }
    Ok(())
}

/// Evaluate a Bezier curve (De Casteljau) across `segs` segments.
pub fn eval_bezier_3d(ctrl: &[Vec3], segs: usize) -> Result<Vec<Vec3>, String> {
    validate_bezier_ctrl(ctrl)?;
    let segs = segs.clamp(4, 128);
    let mut out = Vec::with_capacity(segs + 1);
    let mut work = Vec::with_capacity(ctrl.len());
    for i in 0..=segs {
        let t = (i as f64) / (segs as f64);
        out.push(eval_bezier_point(ctrl, t, &mut work));
    }
    Ok(out)
}

/// Configuration for curvature-aware adaptive Bezier sampling.
#[derive(Debug, Clone, Copy)]
pub struct AdaptiveBezierConfig {
    /// Maximum allowed geometric chord deviation (must be finite and > 0).
    pub tolerance: f64,
    /// Minimum number of output segments (must be >= 1 and <= max_segments).
    pub min_segments: usize,
    /// Maximum number of output segments (must be >= min_segments and <= 4096).
    pub max_segments: usize,
}

impl Default for AdaptiveBezierConfig {
    fn default() -> Self {
        Self {
            tolerance: 1e-3,
            min_segments: 1,
            max_segments: 128,
        }
    }
}

fn max_chord_deviation(ctrl: &[Vec3]) -> f64 {
    let n = ctrl.len();
    if n <= 2 {
        return 0.0;
    }
    let a = ctrl[0];
    let b = ctrl[n - 1];
    let ab = b - a;
    let ab_len_sq = ab.dot(ab);
    let mut max_d = 0.0_f64;
    for p in &ctrl[1..(n - 1)] {
        let d = if ab_len_sq <= 1e-24 {
            (*p - a).len()
        } else {
            let t = ((*p - a).dot(ab) / ab_len_sq).clamp(0.0, 1.0);
            let proj = a + ab * t;
            (*p - proj).len()
        };
        if d > max_d {
            max_d = d;
        }
    }
    max_d
}

fn split_bezier_half(ctrl: &[Vec3]) -> (Vec<Vec3>, Vec<Vec3>) {
    let n = ctrl.len();
    let mut left = Vec::with_capacity(n);
    let mut right = Vec::with_capacity(n);
    let mut work = ctrl.to_vec();
    left.push(work[0]);
    right.push(work[n - 1]);
    for k in 1..n {
        for i in 0..(n - k) {
            work[i] = (work[i] + work[i + 1]) * 0.5;
        }
        left.push(work[0]);
        right.push(work[n - 1 - k]);
    }
    right.reverse();
    (left, right)
}

fn adaptive_subdivide(
    ctrl: &[Vec3],
    t0: f64,
    t1: f64,
    depth: usize,
    min_depth: usize,
    max_depth: usize,
    tolerance: f64,
    max_segments: usize,
    out: &mut Vec<(f64, Vec3)>,
) {
    if out.len() >= max_segments {
        return;
    }
    let dev = max_chord_deviation(ctrl);
    if depth >= max_depth || (depth >= min_depth && dev <= tolerance) {
        return;
    }
    let (left, right) = split_bezier_half(ctrl);
    let tm = 0.5 * (t0 + t1);
    adaptive_subdivide(&left, t0, tm, depth + 1, min_depth, max_depth, tolerance, max_segments, out);
    if out.len() < max_segments {
        out.push((tm, *left.last().unwrap_or(&ctrl[0])));
    }
    adaptive_subdivide(&right, tm, t1, depth + 1, min_depth, max_depth, tolerance, max_segments, out);
}

/// Adaptively sample a Bezier curve based on geometric chord deviation.
/// Preserves exact endpoints and avoids unnecessary subdivisions on nearly straight sections.
pub fn eval_bezier_adaptive_3d(ctrl: &[Vec3], cfg: AdaptiveBezierConfig) -> Result<Vec<Vec3>, String> {
    validate_bezier_ctrl(ctrl)?;
    if !cfg.tolerance.is_finite() || cfg.tolerance <= 0.0 {
        return Err("adaptive bezier tolerance must be finite and > 0".into());
    }
    if cfg.min_segments == 0 {
        return Err("adaptive bezier min_segments must be >= 1".into());
    }
    if cfg.max_segments > 4096 {
        return Err("adaptive bezier max_segments exceeds 4096".into());
    }
    if cfg.min_segments > cfg.max_segments {
        return Err("adaptive bezier min_segments cannot exceed max_segments".into());
    }

    let min_depth = (cfg.min_segments as f64).log2().ceil() as usize;
    let max_depth = ((cfg.max_segments as f64).log2().ceil() as usize).max(min_depth).min(12);

    let mut samples: Vec<(f64, Vec3)> = Vec::with_capacity(cfg.min_segments.max(8) + 1);
    samples.push((0.0, ctrl[0]));
    adaptive_subdivide(
        ctrl,
        0.0,
        1.0,
        0,
        min_depth,
        max_depth,
        cfg.tolerance,
        cfg.max_segments,
        &mut samples,
    );
    samples.push((1.0, ctrl[ctrl.len() - 1]));
    samples.sort_by(|a, b| a.0.total_cmp(&b.0));

    let mut out: Vec<Vec3> = Vec::with_capacity(samples.len());
    for (_, pt) in samples {
        if let Some(prev) = out.last() {
            if (*prev - pt).dot(*prev - pt) <= 1e-24 {
                continue;
            }
        }
        out.push(pt);
    }
    if out.len() == 1 {
        out.push(ctrl[ctrl.len() - 1]);
    } else if let Some(last) = out.last_mut() {
        *last = ctrl[ctrl.len() - 1];
    }
    Ok(out)
}

/// Evaluate the first derivative B'(t) of a Bezier curve at `t` in `[0, 1]`.
pub fn bezier_derivative(ctrl: &[Vec3], t: f64) -> Result<Vec3, String> {
    validate_bezier_ctrl(ctrl)?;
    if !t.is_finite() || !(0.0..=1.0).contains(&t) {
        return Err("bezier parameter t must be finite and in [0, 1]".into());
    }
    let n = ctrl.len() - 1;
    let mut diff: Vec<Vec3> = Vec::with_capacity(n);
    for i in 0..n {
        diff.push((ctrl[i + 1] - ctrl[i]) * (n as f64));
    }
    let mut work = Vec::with_capacity(n);
    Ok(eval_bezier_point(&diff, t, &mut work))
}

/// Evaluate the second derivative B''(t) of a Bezier curve at `t` in `[0, 1]`.
pub fn bezier_second_derivative(ctrl: &[Vec3], t: f64) -> Result<Vec3, String> {
    validate_bezier_ctrl(ctrl)?;
    if !t.is_finite() || !(0.0..=1.0).contains(&t) {
        return Err("bezier parameter t must be finite and in [0, 1]".into());
    }
    if ctrl.len() < 3 {
        return Ok(Vec3::ZERO);
    }
    let n = ctrl.len() - 1;
    let scale = (n * (n - 1)) as f64;
    let mut diff2: Vec<Vec3> = Vec::with_capacity(n - 1);
    for i in 0..(n - 1) {
        diff2.push((ctrl[i + 2] - ctrl[i + 1] * 2.0 + ctrl[i]) * scale);
    }
    let mut work = Vec::with_capacity(n - 1);
    Ok(eval_bezier_point(&diff2, t, &mut work))
}

/// Evaluate the unit tangent vector of a Bezier curve at `t` in `[0, 1]`.
/// Safely handles degenerate derivatives (e.g. repeated control points).
pub fn bezier_tangent(ctrl: &[Vec3], t: f64) -> Result<Vec3, String> {
    let d1 = bezier_derivative(ctrl, t)?;
    let len = d1.len();
    if len > 1e-12 {
        return Ok(d1 / len);
    }
    // Fallback for degenerate derivatives at endpoints or interior cusps.
    if t <= 1e-12 {
        for p in &ctrl[1..] {
            let v = *p - ctrl[0];
            if v.len() > 1e-12 {
                return Ok(v.normalized());
            }
        }
    } else if t >= 1.0 - 1e-12 {
        let last = ctrl[ctrl.len() - 1];
        for p in ctrl[..(ctrl.len() - 1)].iter().rev() {
            let v = last - *p;
            if v.len() > 1e-12 {
                return Ok(v.normalized());
            }
        }
    } else {
        let eps = 1e-4;
        let t_lo = (t - eps).max(0.0);
        let t_hi = (t + eps).min(1.0);
        let mut work = Vec::with_capacity(ctrl.len());
        let p_lo = eval_bezier_point(ctrl, t_lo, &mut work);
        let p_hi = eval_bezier_point(ctrl, t_hi, &mut work);
        let v = p_hi - p_lo;
        if v.len() > 1e-12 {
            return Ok(v.normalized());
        }
    }
    Err("degenerate bezier curve: zero-length tangent".into())
}

/// Evaluate both endpoint unit tangents `(tangent_at_0, tangent_at_1)`.
pub fn bezier_endpoint_tangents(ctrl: &[Vec3]) -> Result<(Vec3, Vec3), String> {
    Ok((bezier_tangent(ctrl, 0.0)?, bezier_tangent(ctrl, 1.0)?))
}

/// Estimate scalar curvature `kappa(t) = ||B'(t) x B''(t)|| / ||B'(t)||^3`.
/// Returns `0.0` when `||B'(t)||` is degenerate.
pub fn bezier_curvature(ctrl: &[Vec3], t: f64) -> Result<f64, String> {
    let d1 = bezier_derivative(ctrl, t)?;
    let speed = d1.len();
    if speed <= 1e-12 {
        return Ok(0.0);
    }
    let d2 = bezier_second_derivative(ctrl, t)?;
    Ok(d1.cross(d2).len() / (speed * speed * speed))
}

fn build_arc_length_table(ctrl: &[Vec3], samples: usize) -> Result<Vec<(f64, f64)>, String> {
    validate_bezier_ctrl(ctrl)?;
    if samples < 2 || samples > 8192 {
        return Err("arc-length samples must be in 2..=8192".into());
    }
    let mut table = Vec::with_capacity(samples + 1);
    let mut work = Vec::with_capacity(ctrl.len());
    let mut prev = eval_bezier_point(ctrl, 0.0, &mut work);
    let mut acc = 0.0_f64;
    table.push((0.0, 0.0));
    for i in 1..=samples {
        let t = (i as f64) / (samples as f64);
        let pt = eval_bezier_point(ctrl, t, &mut work);
        acc += (pt - prev).len();
        table.push((t, acc));
        prev = pt;
    }
    Ok(table)
}

/// Estimate total arc length of a Bezier curve using `samples` subdivisions.
pub fn bezier_arc_length(ctrl: &[Vec3], samples: usize) -> Result<f64, String> {
    let table = build_arc_length_table(ctrl, samples)?;
    Ok(table.last().map_or(0.0, |&(_, l)| l))
}

/// Evaluate a point on the Bezier curve at a given arc-length `distance`.
pub fn bezier_sample_at_arc_length(ctrl: &[Vec3], distance: f64, samples: usize) -> Result<Vec3, String> {
    if !distance.is_finite() || distance < 0.0 {
        return Err("arc-length distance must be finite and >= 0".into());
    }
    let table = build_arc_length_table(ctrl, samples)?;
    let total = table.last().map_or(0.0, |&(_, l)| l);
    if total <= 1e-15 || distance <= 0.0 {
        return Ok(ctrl[0]);
    }
    if distance >= total {
        return Ok(ctrl[ctrl.len() - 1]);
    }
    let idx = table.partition_point(|&(_, l)| l < distance);
    let (t0, l0) = table[idx.saturating_sub(1)];
    let (t1, l1) = table[idx.min(table.len() - 1)];
    let denom = l1 - l0;
    let alpha = if denom > 1e-15 { (distance - l0) / denom } else { 0.0 };
    let t = t0 + (t1 - t0) * alpha;
    let mut work = Vec::with_capacity(ctrl.len());
    Ok(eval_bezier_point(ctrl, t, &mut work))
}

/// Sample a Bezier curve at approximately uniform arc-length intervals across `segs` segments.
pub fn eval_bezier_arc_length_3d(ctrl: &[Vec3], segs: usize, samples: usize) -> Result<Vec<Vec3>, String> {
    if segs == 0 || segs > 4096 {
        return Err("arc-length bezier segs must be in 1..=4096".into());
    }
    let table = build_arc_length_table(ctrl, samples)?;
    let total = table.last().map_or(0.0, |&(_, l)| l);
    let mut out = Vec::with_capacity(segs + 1);
    let mut work = Vec::with_capacity(ctrl.len());
    out.push(ctrl[0]);
    for i in 1..segs {
        let target = total * (i as f64) / (segs as f64);
        let idx = table.partition_point(|&(_, l)| l < target);
        let (t0, l0) = table[idx.saturating_sub(1)];
        let (t1, l1) = table[idx.min(table.len() - 1)];
        let denom = l1 - l0;
        let alpha = if denom > 1e-15 { (target - l0) / denom } else { 0.0 };
        let t = t0 + (t1 - t0) * alpha;
        out.push(eval_bezier_point(ctrl, t, &mut work));
    }
    out.push(ctrl[ctrl.len() - 1]);
    Ok(out)
}

/// Evaluate a clamped uniform B-Spline / NURBS curve (Cox-de Boor) of `degree` (1..=5).
pub fn eval_nurbs_3d(ctrl: &[Vec3], weights: Option<&[f64]>, degree: usize, segs: usize) -> Result<Vec<Vec3>, String> {
    let n = ctrl.len();
    if n < 2 {
        return Err("nurbs requires at least 2 control points".into());
    }
    if n > 128 {
        return Err("nurbs exceeds 128 control points".into());
    }
    let p = degree.clamp(1, (n - 1).min(5));
    let segs = segs.clamp(4, 128);

    // Clamped uniform knot vector of length n + p + 1
    let m = n + p;
    let mut knots = vec![0.0f64; m + 1];
    let internal = m - 2 * p;
    for (i, knot) in knots.iter_mut().enumerate().take(m + 1) {
        if i <= p {
            *knot = 0.0;
        } else if i >= m - p {
            *knot = 1.0;
        } else {
            *knot = ((i - p) as f64) / (internal.max(1) as f64);
        }
    }

    let mut out = Vec::with_capacity(segs + 1);
    for s in 0..=segs {
        let u = if s == segs { 1.0 - 1e-12 } else { (s as f64) / (segs as f64) };
        // Cox-de Boor basis evaluation
        let mut basis = vec![0.0f64; n];
        for i in 0..n {
            if u >= knots[i] && u < knots[i + 1] {
                basis[i] = 1.0;
            }
        }
        for d in 1..=p {
            let mut next = vec![0.0f64; n];
            for i in 0..n {
                let d1 = knots[i + d] - knots[i];
                let t1 = if d1.abs() > 1e-12 { ((u - knots[i]) / d1) * basis[i] } else { 0.0 };
                let t2 = if i + 1 < n {
                    let d2 = knots[i + d + 1] - knots[i + 1];
                    if d2.abs() > 1e-12 { ((knots[i + d + 1] - u) / d2) * basis[i + 1] } else { 0.0 }
                } else {
                    0.0
                };
                next[i] = t1 + t2;
            }
            basis = next;
        }
        let mut num = Vec3::ZERO;
        let mut den = 0.0f64;
        for i in 0..n {
            let w = weights.and_then(|ws| ws.get(i).copied()).unwrap_or(1.0).max(1e-6);
            let bw = basis[i] * w;
            num += ctrl[i] * bw;
            den += bw;
        }
        out.push(if den.abs() > 1e-12 { num / den } else { ctrl[n - 1] });
    }
    if let Some(last) = out.last_mut() {
        *last = ctrl[n - 1];
    }
    Ok(out)
}

fn validate_nurbs_inputs(
    ctrl: &[Vec3],
    weights: Option<&[f64]>,
    knots: &[f64],
    degree: usize,
) -> Result<Vec<f64>, String> {
    let n = ctrl.len();
    if n < 2 {
        return Err("nurbs requires at least 2 control points".into());
    }
    if n > 128 {
        return Err("nurbs exceeds 128 control points".into());
    }
    if degree == 0 || degree >= n {
        return Err(format!("invalid nurbs degree {degree} for {n} control points"));
    }
    if knots.len() != n + degree + 1 {
        return Err(format!(
            "nurbs knot vector length {} != n ({n}) + degree ({degree}) + 1",
            knots.len()
        ));
    }
    if knots.windows(2).any(|w| !w[0].is_finite() || !w[1].is_finite() || w[1] < w[0]) {
        return Err("nurbs knot vector must be finite and non-decreasing".into());
    }
    for (i, p) in ctrl.iter().enumerate() {
        if !p.x.is_finite() || !p.y.is_finite() || !p.z.is_finite() {
            return Err(format!("nurbs control point {i} has non-finite coordinates"));
        }
    }
    let w = match weights {
        Some(ws) => {
            if ws.len() != n {
                return Err(format!("nurbs weights length {} != control points {n}", ws.len()));
            }
            if ws.iter().any(|&v| !v.is_finite() || v <= 0.0) {
                return Err("nurbs weights must be finite and strictly positive".into());
            }
            ws.to_vec()
        }
        None => vec![1.0; n],
    };
    Ok(w)
}

fn nurbs_basis_and_derivs(n: usize, p: usize, knots: &[f64], u: f64) -> (Vec<f64>, Vec<f64>) {
    let u_min = knots[p];
    let u_max = knots[n];
    let u_clamped = if u >= u_max { u_max - 1e-12 } else { u.max(u_min) };
    let mut b = vec![0.0_f64; n];
    for i in 0..n {
        if u_clamped >= knots[i] && u_clamped < knots[i + 1] {
            b[i] = 1.0;
        }
    }
    let mut prev_b = b.clone();
    for d in 1..=p {
        let mut next = vec![0.0_f64; n];
        for i in 0..n {
            let d1 = knots[i + d] - knots[i];
            let t1 = if d1.abs() > 1e-12 { ((u_clamped - knots[i]) / d1) * b[i] } else { 0.0 };
            let t2 = if i + 1 < n {
                let d2 = knots[i + d + 1] - knots[i + 1];
                if d2.abs() > 1e-12 { ((knots[i + d + 1] - u_clamped) / d2) * b[i + 1] } else { 0.0 }
            } else {
                0.0
            };
            next[i] = t1 + t2;
        }
        if d == p - 1 {
            prev_b = next.clone();
        }
        b = next;
    }
    let mut db = vec![0.0_f64; n];
    for i in 0..n {
        let d1 = knots[i + p] - knots[i];
        let t1 = if d1.abs() > 1e-12 { (p as f64 / d1) * prev_b[i] } else { 0.0 };
        let t2 = if i + 1 < n {
            let d2 = knots[i + p + 1] - knots[i + 1];
            if d2.abs() > 1e-12 { (p as f64 / d2) * prev_b[i + 1] } else { 0.0 }
        } else {
            0.0
        };
        db[i] = t1 - t2;
    }
    (b, db)
}

/// Evaluate a rational NURBS 3D curve with a custom knot vector across `segs` segments.
pub fn eval_nurbs_3d_with_knots(
    ctrl: &[Vec3],
    weights: Option<&[f64]>,
    knots: &[f64],
    degree: usize,
    segs: usize,
) -> Result<Vec<Vec3>, String> {
    let w = validate_nurbs_inputs(ctrl, weights, knots, degree)?;
    let n = ctrl.len();
    let segs = segs.clamp(4, 512);
    let u0 = knots[degree];
    let u1 = knots[n];
    let mut out = Vec::with_capacity(segs + 1);
    for s in 0..=segs {
        let u = u0 + (u1 - u0) * (s as f64) / (segs as f64);
        let (basis, _) = nurbs_basis_and_derivs(n, degree, knots, u);
        let mut num = Vec3::ZERO;
        let mut den = 0.0_f64;
        for i in 0..n {
            let bw = basis[i] * w[i];
            num += ctrl[i] * bw;
            den += bw;
        }
        out.push(if den.abs() > 1e-12 { num / den } else { ctrl[n - 1] });
    }
    Ok(out)
}

/// Evaluate the first derivative `C'(u)` of a rational NURBS curve using the quotient rule.
pub fn nurbs_derivative(
    ctrl: &[Vec3],
    weights: Option<&[f64]>,
    knots: &[f64],
    degree: usize,
    u: f64,
) -> Result<Vec3, String> {
    if !u.is_finite() {
        return Err("nurbs parameter u must be finite".into());
    }
    let w = validate_nurbs_inputs(ctrl, weights, knots, degree)?;
    let n = ctrl.len();
    let (b, db) = nurbs_basis_and_derivs(n, degree, knots, u);
    let mut a = Vec3::ZERO;
    let mut da = Vec3::ZERO;
    let mut w_sum = 0.0_f64;
    let mut dw_sum = 0.0_f64;
    for i in 0..n {
        let wi = w[i];
        a += ctrl[i] * (b[i] * wi);
        da += ctrl[i] * (db[i] * wi);
        w_sum += b[i] * wi;
        dw_sum += db[i] * wi;
    }
    if w_sum.abs() <= 1e-12 {
        return Err("degenerate nurbs weight sum".into());
    }
    Ok((da * w_sum - a * dw_sum) / (w_sum * w_sum))
}

/// Evaluate the unit tangent vector of a rational NURBS curve at `u`.
pub fn nurbs_tangent(
    ctrl: &[Vec3],
    weights: Option<&[f64]>,
    knots: &[f64],
    degree: usize,
    u: f64,
) -> Result<Vec3, String> {
    let d = nurbs_derivative(ctrl, weights, knots, degree, u)?;
    if d.len() > 1e-12 {
        Ok(d.normalized())
    } else {
        Err("degenerate nurbs tangent: zero-length derivative".into())
    }
}

/// Insert a single knot `u_new` into a rational NURBS curve (Boehm's algorithm).
/// Returns `(new_ctrl, new_weights, new_knots)`.
pub fn nurbs_insert_knot(
    ctrl: &[Vec3],
    weights: Option<&[f64]>,
    knots: &[f64],
    degree: usize,
    u_new: f64,
) -> Result<(Vec<Vec3>, Vec<f64>, Vec<f64>), String> {
    let w = validate_nurbs_inputs(ctrl, weights, knots, degree)?;
    let n = ctrl.len();
    let u0 = knots[degree];
    let u1 = knots[n];
    if !u_new.is_finite() || u_new < u0 || u_new > u1 {
        return Err(format!("knot {u_new} outside domain [{u0}, {u1}]"));
    }
    // Find knot span k such that knots[k] <= u_new < knots[k+1] (or k = n - 1 at u1)
    let k = if (u_new - u1).abs() <= 1e-12 {
        n - 1
    } else {
        (degree..n)
            .find(|&i| u_new >= knots[i] && u_new < knots[i + 1])
            .unwrap_or(n - 1)
    };

    let mut new_ctrl = Vec::with_capacity(n + 1);
    let mut new_w = Vec::with_capacity(n + 1);
    for i in 0..=n {
        if i <= k - degree {
            new_ctrl.push(ctrl[i]);
            new_w.push(w[i]);
        } else if i > k {
            new_ctrl.push(ctrl[i - 1]);
            new_w.push(w[i - 1]);
        } else {
            let denom = knots[i + degree] - knots[i];
            let alpha = if denom.abs() > 1e-12 { (u_new - knots[i]) / denom } else { 0.0 };
            let p_prev = ctrl[i - 1] * w[i - 1];
            let p_curr = ctrl[i] * w[i];
            let w_interp = (1.0 - alpha) * w[i - 1] + alpha * w[i];
            let p_interp = p_prev * (1.0 - alpha) + p_curr * alpha;
            new_ctrl.push(p_interp / w_interp);
            new_w.push(w_interp);
        }
    }
    let mut new_knots = Vec::with_capacity(knots.len() + 1);
    new_knots.extend_from_slice(&knots[..=k]);
    new_knots.push(u_new);
    new_knots.extend_from_slice(&knots[(k + 1)..]);
    Ok((new_ctrl, new_w, new_knots))
}

/// Analyze parametric continuity `C^k` at each interior unique knot of a NURBS knot vector.
/// Returns `Vec<(knot_value, continuity_order)>`.
pub fn nurbs_continuity(knots: &[f64], degree: usize) -> Result<Vec<(f64, usize)>, String> {
    if knots.len() < 2 * (degree + 1) {
        return Err("knot vector too short for degree".into());
    }
    if knots.windows(2).any(|w| !w[0].is_finite() || !w[1].is_finite() || w[1] < w[0]) {
        return Err("knot vector must be finite and non-decreasing".into());
    }
    let interior = &knots[(degree + 1)..(knots.len() - degree - 1)];
    let mut out = Vec::new();
    let mut i = 0;
    while i < interior.len() {
        let val = interior[i];
        let mut mult = 1;
        while i + mult < interior.len() && (interior[i + mult] - val).abs() <= 1e-12 {
            mult += 1;
        }
        let ck = degree.saturating_sub(mult);
        out.push((val, ck));
        i += mult;
    }
    Ok(out)
}

pub(crate) fn poly_area_2d(pts: &[(f64, f64)]) -> f64 {
    let n = pts.len();
    let mut a = 0.0;
    for i in 0..n {
        let (x0, y0) = pts[i];
        let (x1, y1) = pts[(i + 1) % n];
        a += x0 * y1 - x1 * y0;
    }
    0.5 * a
}

fn cross2d(a: (f64, f64), b: (f64, f64), c: (f64, f64)) -> f64 {
    (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0)
}

fn pt_in_tri_2d(p: (f64, f64), a: (f64, f64), b: (f64, f64), c: (f64, f64)) -> bool {
    let c1 = cross2d(a, b, p);
    let c2 = cross2d(b, c, p);
    let c3 = cross2d(c, a, p);
    c1 >= -1e-11 && c2 >= -1e-11 && c3 >= -1e-11
}

pub(crate) fn segs_properly_intersect(a: (f64, f64), b: (f64, f64), c: (f64, f64), d: (f64, f64)) -> bool {
    let d1 = cross2d(a, b, c);
    let d2 = cross2d(a, b, d);
    let d3 = cross2d(c, d, a);
    let d4 = cross2d(c, d, b);
    ((d1 > 1e-11 && d2 < -1e-11) || (d1 < -1e-11 && d2 > 1e-11))
        && ((d3 > 1e-11 && d4 < -1e-11) || (d3 < -1e-11 && d4 > 1e-11))
}

fn ear_clip_2d(poly: &[(f64, f64)], indices: &[usize]) -> Vec<[usize; 3]> {
    let mut rem: Vec<usize> = (0..poly.len()).collect();
    let mut tris = Vec::with_capacity(poly.len().saturating_sub(2));
    let mut guard = poly.len() * poly.len() + 16;
    while rem.len() > 3 && guard > 0 {
        guard -= 1;
        let m = rem.len();
        let mut clipped = false;
        for i in 0..m {
            let ip = rem[(i + m - 1) % m];
            let ic = rem[i];
            let inx = rem[(i + 1) % m];
            let a = poly[ip];
            let b = poly[ic];
            let c = poly[inx];
            if cross2d(a, b, c) <= 1e-11 {
                continue;
            }
            let mut has_inside = false;
            for &k in &rem {
                if k == ip || k == ic || k == inx { continue; }
                let pk = poly[k];
                // Ignore bridge duplicate coordinates
                if (pk.0 - a.0).abs() < 1e-10 && (pk.1 - a.1).abs() < 1e-10 { continue; }
                if (pk.0 - b.0).abs() < 1e-10 && (pk.1 - b.1).abs() < 1e-10 { continue; }
                if (pk.0 - c.0).abs() < 1e-10 && (pk.1 - c.1).abs() < 1e-10 { continue; }
                if pt_in_tri_2d(pk, a, b, c) {
                    has_inside = true;
                    break;
                }
            }
            if !has_inside {
                if indices[ip] != indices[ic] && indices[ic] != indices[inx] && indices[inx] != indices[ip] {
                    tris.push([indices[ip], indices[ic], indices[inx]]);
                }
                rem.remove(i);
                clipped = true;
                break;
            }
        }
        if !clipped {
            // Degenerate/collinear fallback: clip best positive-area corner
            let mut best_i = 0usize;
            let mut best_a = -1e30;
            for i in 0..m {
                let a = cross2d(poly[rem[(i + m - 1) % m]], poly[rem[i]], poly[rem[(i + 1) % m]]);
                if a > best_a {
                    best_a = a;
                    best_i = i;
                }
            }
            let ip = rem[(best_i + m - 1) % m];
            let ic = rem[best_i];
            let inx = rem[(best_i + 1) % m];
            if indices[ip] != indices[ic] && indices[ic] != indices[inx] && indices[inx] != indices[ip] {
                tris.push([indices[ip], indices[ic], indices[inx]]);
            }
            rem.remove(best_i);
        }
    }
    if rem.len() == 3 {
        let (a, b, c) = (indices[rem[0]], indices[rem[1]], indices[rem[2]]);
        if a != b && b != c && c != a {
            tris.push([a, b, c]);
        }
    }
    tris
}

/// Ray-casting point-in-polygon test in 2D (even-odd rule).
pub(crate) fn pt_in_poly_2d(p: (f64, f64), poly: &[(f64, f64)]) -> bool {
    let n = poly.len();
    let mut inside = false;
    let mut j = n.saturating_sub(1);
    for i in 0..n {
        let (xi, yi) = poly[i];
        let (xj, yj) = poly[j];
        let cond = (yi > p.1) != (yj > p.1);
        if cond {
            let x_int = (xj - xi) * (p.1 - yi) / (yj - yi) + xi;
            if p.0 < x_int {
                inside = !inside;
            }
        }
        j = i;
    }
    inside
}

pub(crate) type HoleLoop2d = (Vec<(f64, f64)>, Vec<usize>);

/// Whether `p` lies on the open segment `a`-`b` (not at its ends), within a scale-relative tolerance.
fn pt_on_open_seg_2d(p: (f64, f64), a: (f64, f64), b: (f64, f64)) -> bool {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let len2 = dx * dx + dy * dy;
    if len2 <= 1e-24 {
        return false;
    }
    let len = len2.sqrt();
    let tol = 1e-9 * len.max(1.0);
    if cross2d(a, b, p).abs() / len > tol {
        return false;
    }
    let t = ((p.0 - a.0) * dx + (p.1 - a.1) * dy) / len2;
    let end_eps = tol / len;
    t > end_eps && t < 1.0 - end_eps
}

/// Whether the direction from loop vertex `a` (between `prev` and `next`) toward `b` points into
/// the region on the loop's left (the material side of a CCW outer loop or a CW hole loop).
fn locally_inside_2d(prev: (f64, f64), a: (f64, f64), next: (f64, f64), b: (f64, f64)) -> bool {
    if cross2d(prev, a, next) > 0.0 {
        cross2d(a, next, b) > 0.0 && cross2d(prev, a, b) > 0.0
    } else {
        cross2d(a, next, b) > 0.0 || cross2d(prev, a, b) > 0.0
    }
}

/// Index of the vertex of `stitched` to bridge hole vertex `h_pts[h_start]` to.
///
/// Prefers the closest vertex (penalising ones to the left) whose bridge provably stays inside the
/// region: it crosses no edge, passes through no vertex of the stitched loop, this hole or any hole
/// still to be stitched, and its midpoint lies inside `outer` and outside every hole (#184: a bridge
/// that ran through its own hole produced overlapping triangles). If no such bridge exists (degenerate
/// input) it falls back to plain edge-crossing visibility, as before.
fn choose_hole_bridge(
    stitched: &[(f64, f64)],
    h_pts: &[(f64, f64)],
    h_start: usize,
    pending: &[&[(f64, f64)]],
    outer: &[(f64, f64)],
    all_holes: &[&[(f64, f64)]],
) -> usize {
    let hp = h_pts[h_start];
    let sn = stitched.len();
    let hn = h_pts.len();
    let same = |a: (f64, f64), b: (f64, f64)| (a.0 - b.0).abs() < 1e-10 && (a.1 - b.1).abs() < 1e-10;
    for strict in [true, false] {
        let mut best: Option<(usize, f64)> = None;
        for oi in 0..sn {
            let op = stitched[oi];
            let dx = op.0 - hp.0;
            let dy = op.1 - hp.1;
            let mut blocked = (0..sn).any(|ei| {
                let en = (ei + 1) % sn;
                ei != oi && en != oi && segs_properly_intersect(hp, op, stitched[ei], stitched[en])
            }) || (0..hn).any(|ei| {
                let en = (ei + 1) % hn;
                ei != h_start && en != h_start && segs_properly_intersect(hp, op, h_pts[ei], h_pts[en])
            });
            if !blocked && strict {
                // Enter each end through its material-side wedge: a vertex already used by an
                // earlier bridge appears twice, and only one copy faces this hole.
                let (sp, sn_) = (stitched[(oi + sn - 1) % sn], stitched[(oi + 1) % sn]);
                let (hp_prev, hp_next) = (h_pts[(h_start + hn - 1) % hn], h_pts[(h_start + 1) % hn]);
                if !locally_inside_2d(sp, op, sn_, hp) || !locally_inside_2d(hp_prev, hp, hp_next, op) {
                    blocked = true;
                }
            }
            if !blocked && strict {
                let loops = [stitched, h_pts].into_iter().chain(pending.iter().copied());
                for lp in loops {
                    let n = lp.len();
                    for i in 0..n {
                        let (e0, e1) = (lp[i], lp[(i + 1) % n]);
                        if segs_properly_intersect(hp, op, e0, e1)
                            || (!same(e0, hp) && !same(e0, op) && pt_on_open_seg_2d(e0, hp, op))
                        {
                            blocked = true;
                            break;
                        }
                    }
                    if blocked {
                        break;
                    }
                }
                let mid = ((hp.0 + op.0) * 0.5, (hp.1 + op.1) * 0.5);
                if !blocked && (!pt_in_poly_2d(mid, outer) || all_holes.iter().any(|h| pt_in_poly_2d(mid, h))) {
                    blocked = true;
                }
            }
            if !blocked {
                let penalty = if dx < -1e-9 { 10.0 } else { 1.0 };
                let score = (dx * dx + dy * dy) * penalty;
                if best.is_none_or(|(_, b)| score < b) {
                    best = Some((oi, score));
                }
            }
        }
        if let Some((oi, _)) = best {
            return oi;
        }
    }
    0
}

/// Triangulate a CCW 2D outer polygon with zero or more CW inner holes, returning
/// triangle index triples using the caller's mesh vertex indices.
pub(crate) fn triangulate_polygon_with_holes_2d(
    outer_pts: &[(f64, f64)],
    outer_idx: &[usize],
    holes: &[HoleLoop2d],
) -> Vec<[usize; 3]> {
    if outer_pts.len() < 3 || outer_pts.len() != outer_idx.len() {
        return Vec::new();
    }
    let mut stitched_pts: Vec<(f64, f64)> = outer_pts.to_vec();
    let mut stitched_idx: Vec<usize> = outer_idx.to_vec();

    // Sort holes descending by rightmost X so earlier bridges never obstruct later holes.
    let mut hole_order: Vec<(usize, usize, f64)> = holes
        .iter()
        .enumerate()
        .filter(|(_, (pts, idx))| pts.len() >= 3 && pts.len() == idx.len())
        .filter_map(|(hi, (pts, _))| {
            let (best_j, p) = pts
                .iter()
                .enumerate()
                .max_by(|a, b| a.1 .0.total_cmp(&b.1 .0))?;
            Some((hi, best_j, p.0))
        })
        .collect();
    hole_order.sort_by(|a, b| b.2.total_cmp(&a.2));

    let all_holes: Vec<&[(f64, f64)]> = holes.iter().map(|(p, _)| p.as_slice()).collect();
    let mut pending: Vec<usize> = hole_order.iter().map(|h| h.0).collect();
    for (hi, h_start, _) in hole_order {
        pending.retain(|&p| p != hi);
        let (h_pts, h_idx) = &holes[hi];
        let pend: Vec<&[(f64, f64)]> = pending.iter().map(|&p| holes[p].0.as_slice()).collect();
        let best_oi = choose_hole_bridge(&stitched_pts, h_pts, h_start, &pend, outer_pts, &all_holes);
        let sn = stitched_pts.len();
        let hn = h_pts.len();
        let mut new_pts = Vec::with_capacity(sn + hn + 2);
        let mut new_idx = Vec::with_capacity(sn + hn + 2);
        for i in 0..=best_oi {
            new_pts.push(stitched_pts[i]);
            new_idx.push(stitched_idx[i]);
        }
        for k in 0..=hn {
            let idx = (h_start + k) % hn;
            new_pts.push(h_pts[idx]);
            new_idx.push(h_idx[idx]);
        }
        for i in best_oi..sn {
            new_pts.push(stitched_pts[i]);
            new_idx.push(stitched_idx[i]);
        }
        stitched_pts = new_pts;
        stitched_idx = new_idx;
    }

    ear_clip_2d(&stitched_pts, &stitched_idx)
}

/// Extrude a 2D polygon with arbitrary inner holes along Z in `[z0, z1]` into a 100% watertight solid!
/// Uses mutual-visibility hole bridging (sorted by rightmost hole vertex) + ear-clipping triangulation.
pub fn make_extrude_2d_with_holes(
    outer_in: &[(f64, f64)],
    holes_in: &[Vec<(f64, f64)>],
    z0: f64,
    z1: f64,
    op_id: u32,
) -> Result<PolyMesh, String> {
    if outer_in.len() < 3 {
        return Err("extrude2d requires at least 3 outer polygon points".into());
    }
    if holes_in.len() > 32 {
        return Err("extrude2d exceeds maximum of 32 holes".into());
    }
    let (z_lo, z_hi) = if z0 <= z1 { (z0, z1) } else { (z1, z0) };
    if (z_hi - z_lo).abs() < 1e-6 {
        return Err("extrude2d height must be non-zero".into());
    }

    let mut outer = outer_in.to_vec();
    if poly_area_2d(&outer) < 0.0 {
        outer.reverse(); // CCW
    }

    let mut holes: Vec<Vec<(f64, f64)>> = Vec::with_capacity(holes_in.len());
    for h in holes_in {
        if h.len() < 3 {
            return Err("each hole polygon must have >= 3 points".into());
        }
        let mut hv = h.clone();
        if poly_area_2d(&hv) > 0.0 {
            hv.reverse(); // CW for inner holes
        }
        holes.push(hv);
    }

    // Add all bottom and top vertices directly to PolyMesh
    let mut m = PolyMesh::new();
    let mut bot_loops: Vec<Vec<usize>> = Vec::with_capacity(1 + holes.len());
    let mut top_loops: Vec<Vec<usize>> = Vec::with_capacity(1 + holes.len());

    let mut add_loop = |pts: &[(f64, f64)]| -> (Vec<usize>, Vec<usize>) {
        let mut bl = Vec::with_capacity(pts.len());
        let mut tl = Vec::with_capacity(pts.len());
        for &(x, y) in pts {
            bl.push(m.add_vert(Vec3::new(x, y, z_lo)));
            tl.push(m.add_vert(Vec3::new(x, y, z_hi)));
        }
        (bl, tl)
    };
    let (ob, ot) = add_loop(&outer);
    bot_loops.push(ob);
    top_loops.push(ot);
    for h in &holes {
        let (hb, ht) = add_loop(h);
        bot_loops.push(hb);
        top_loops.push(ht);
    }

    // Build side walls: outer (CCW -> outward) and inner holes (CW -> inward toward hole cavity!)
    for (li, (bl, tl)) in bot_loops.iter().zip(top_loops.iter()).enumerate() {
        let k = bl.len();
        let tag = if li == 0 { "side" } else { "hole" };
        for i in 0..k {
            let ni = (i + 1) % k;
            m.add_face(smallvec![bl[i], bl[ni], tl[ni], tl[i]], op_id, Some(tag));
        }
    }

    // Bridge all holes into the outer polygon (sorted descending by max-X vertex of each hole)
    let mut hole_order: Vec<(usize, usize, f64)> = holes
        .iter()
        .enumerate()
        .filter_map(|(hi, h)| {
            let (best_j, p) = h
                .iter()
                .enumerate()
                .max_by(|a, b| a.1 .0.total_cmp(&b.1 .0))?;
            Some((hi, best_j, p.0))
        })
        .collect();
    hole_order.sort_by(|a, b| b.2.total_cmp(&a.2));

    let mut stitched_pts: Vec<(f64, f64)> = outer.clone();
    let mut stitched_top: Vec<usize> = top_loops[0].clone();
    let mut stitched_bot: Vec<usize> = bot_loops[0].clone();

    let all_holes: Vec<&[(f64, f64)]> = holes.iter().map(Vec::as_slice).collect();
    let mut pending: Vec<usize> = hole_order.iter().map(|h| h.0).collect();
    for (hi, h_start, _) in hole_order {
        pending.retain(|&p| p != hi);
        let h_pts = &holes[hi];
        let h_top = &top_loops[hi + 1];
        let h_bot = &bot_loops[hi + 1];
        let pend: Vec<&[(f64, f64)]> = pending.iter().map(|&p| holes[p].as_slice()).collect();
        let best_oi = choose_hole_bridge(&stitched_pts, h_pts, h_start, &pend, &outer, &all_holes);
        let sn = stitched_pts.len();

        // Splice hole loop (starting at h_start) into stitched polygon at best_oi
        let hn = h_pts.len();
        let mut new_pts = Vec::with_capacity(sn + hn + 2);
        let mut new_top = Vec::with_capacity(sn + hn + 2);
        let mut new_bot = Vec::with_capacity(sn + hn + 2);

        for i in 0..=best_oi {
            new_pts.push(stitched_pts[i]);
            new_top.push(stitched_top[i]);
            new_bot.push(stitched_bot[i]);
        }
        for k in 0..=hn {
            let idx = (h_start + k) % hn;
            new_pts.push(h_pts[idx]);
            new_top.push(h_top[idx]);
            new_bot.push(h_bot[idx]);
        }
        for i in best_oi..sn {
            new_pts.push(stitched_pts[i]);
            new_top.push(stitched_top[i]);
            new_bot.push(stitched_bot[i]);
        }
        stitched_pts = new_pts;
        stitched_top = new_top;
        stitched_bot = new_bot;
    }

    // Triangulate top cap (CCW -> +Z) and bottom cap (CW -> -Z)
    let top_tris = ear_clip_2d(&stitched_pts, &stitched_top);
    let bot_tris = ear_clip_2d(&stitched_pts, &stitched_bot);
    let s_top = m.add_surface(AnalyticSurface::plane(Vec3::new(0.0, 0.0, z_hi), Vec3::Z));
    let s_bot = m.add_surface(AnalyticSurface::plane(Vec3::new(0.0, 0.0, z_lo), -Vec3::Z));
    let side_count = m.faces.len();
    for [a, b, c] in top_tris {
        let fi = m.add_face(smallvec![a, b, c], op_id, Some("top"));
        m.faces[fi].surface = Some(SurfaceRef::new(s_top, true));
    }
    for [a, b, c] in bot_tris {
        let fi = m.add_face(smallvec![a, c, b], op_id, Some("bottom"));
        m.faces[fi].surface = Some(SurfaceRef::new(s_bot, true));
    }
    m.ensure_outward_winding();
    for fi in 0..side_count {
        let n = m.face_normal(fi);
        if n.len_sq() > 0.5 {
            let p0 = m.verts[m.faces[fi].verts[0]];
            let sid = m.add_surface(AnalyticSurface::plane(p0, n));
            m.faces[fi].surface = Some(SurfaceRef::new(sid, true));
        }
    }
    Ok(m)
}

/// Advanced 3D rail sweep supporting linear taper (`scale_end`) and progressive twist (`twist_deg`).
pub fn make_sweep_advanced(
    profile_2d: &[(f64, f64)],
    path: &[Vec3],
    scale_end: f64,
    twist_deg: f64,
    closed: bool,
    op_id: u32,
) -> Result<PolyMesh, String> {
    if profile_2d.len() < 3 {
        return Err("sweep requires >= 3 profile points".into());
    }
    if path.len() < 2 {
        return Err("sweep requires >= 2 path points".into());
    }
    if path.len() > 256 {
        return Err("sweep path exceeds 256 points".into());
    }
    let mut prof = profile_2d.to_vec();
    if poly_area_2d(&prof) < 0.0 {
        prof.reverse();
    }
    let n = path.len();
    let mut m = PolyMesh::new();
    let twist_rad = twist_deg.to_radians();
    let sc_end = scale_end.clamp(0.05, 10.0);
    let rings = crate::primitives::add_sweep_rings(&mut m, path, closed, Vec3::Z, "sweep", &|i| {
        let u = (i as f64) / ((n - 1).max(1) as f64);
        let sc = 1.0 + (sc_end - 1.0) * u;
        let (st, ct) = (twist_rad * u).sin_cos();
        prof.iter().map(|&(px, py)| ((px * ct - py * st) * sc, (px * st + py * ct) * sc)).collect()
    })?;

    let seg_count = if closed { n } else { n - 1 };
    let np = prof.len();
    for i in 0..seg_count {
        let ni = (i + 1) % n;
        for j in 0..np {
            let nj = (j + 1) % np;
            m.add_face(smallvec![rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]], op_id, Some("sweep"));
        }
    }
    if !closed {
        let start_cap: SmallVec<[usize; 4]> = rings[0].iter().copied().collect();
        m.add_face(start_cap, op_id, Some("cap_start"));
        let end_cap: SmallVec<[usize; 4]> = rings[n - 1].iter().rev().copied().collect();
        m.add_face(end_cap, op_id, Some("cap_end"));
    }
    m.ensure_outward_winding();
    Ok(m)
}
