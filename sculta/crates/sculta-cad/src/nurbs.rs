//! Pure-Rust rational tensor-product NURBS surface evaluator & tessellator.
//!
//! Delegates to [`sculta_core::nurbs::NurbsSurface`] while preserving
//! `sculta-cad`'s [`CadError::Nurbs`] error type.

use crate::{CadError, Result};
use sculta_core::math::Vec3;
use sculta_core::PolyMesh;

pub use sculta_core::nurbs::NurbsTessOptions;

/// Rational tensor-product NURBS surface `S(u, v)`.
#[derive(Debug, Clone)]
pub struct NurbsSurface(pub sculta_core::nurbs::NurbsSurface);

impl NurbsSurface {
    pub fn new(
        degree_u: usize,
        degree_v: usize,
        knots_u: Vec<f64>,
        knots_v: Vec<f64>,
        ctrl_pts: Vec<Vec<Vec3>>,
        weights: Option<Vec<Vec<f64>>>,
    ) -> Result<Self> {
        sculta_core::nurbs::NurbsSurface::new(degree_u, degree_v, knots_u, knots_v, ctrl_pts, weights)
            .map(Self)
            .map_err(CadError::Nurbs)
    }

    pub fn from_step_knots(
        degree_u: usize,
        degree_v: usize,
        u_mults: &[usize],
        u_unique: &[f64],
        v_mults: &[usize],
        v_unique: &[f64],
        ctrl_pts: Vec<Vec<Vec3>>,
        weights: Option<Vec<Vec<f64>>>,
    ) -> Result<Self> {
        sculta_core::nurbs::NurbsSurface::from_step_knots(
            degree_u, degree_v, u_mults, u_unique, v_mults, v_unique, ctrl_pts, weights,
        )
        .map(Self)
        .map_err(CadError::Nurbs)
    }

    pub fn clamped_uniform(
        degree_u: usize,
        degree_v: usize,
        ctrl_pts: Vec<Vec<Vec3>>,
        weights: Option<Vec<Vec<f64>>>,
    ) -> Result<Self> {
        sculta_core::nurbs::NurbsSurface::clamped_uniform(degree_u, degree_v, ctrl_pts, weights)
            .map(Self)
            .map_err(CadError::Nurbs)
    }

    pub fn bilinear_patch(p00: Vec3, p10: Vec3, p01: Vec3, p11: Vec3) -> Result<Self> {
        sculta_core::nurbs::NurbsSurface::bilinear_patch(p00, p10, p01, p11)
            .map(Self)
            .map_err(CadError::Nurbs)
    }

    pub fn coons_patch(c_u0: &[Vec3], c_u1: &[Vec3], c_v0: &[Vec3], c_v1: &[Vec3]) -> Result<Self> {
        sculta_core::nurbs::NurbsSurface::coons_patch(c_u0, c_u1, c_v0, c_v1)
            .map(Self)
            .map_err(CadError::Nurbs)
    }

    pub fn domain(&self) -> ((f64, f64), (f64, f64)) {
        self.0.domain()
    }

    pub fn eval_point(&self, u: f64, v: f64) -> Vec3 {
        self.0.eval_point(u, v)
    }

    pub fn eval_point_and_partials(&self, u: f64, v: f64) -> (Vec3, Vec3, Vec3) {
        self.0.eval_point_and_partials(u, v)
    }

    pub fn eval_point_and_normal(&self, u: f64, v: f64) -> (Vec3, Vec3) {
        self.0.eval_point_and_normal(u, v)
    }

    pub fn tessellate(&self, opts: NurbsTessOptions) -> Result<PolyMesh> {
        self.0.tessellate(opts).map_err(CadError::Nurbs)
    }
}
