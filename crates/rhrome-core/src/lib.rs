//! Shared primitives used by every Rhrome crate.
//!
//! This crate is intentionally dependency-light and platform-independent so that
//! it can be unit-tested without a browser engine.

pub mod calc;
pub mod ids;
pub mod internal;
pub mod omnibox;
pub mod paths;

pub const APP_NAME: &str = "Rhrome";
pub const VENDOR: &str = "Rhrome";
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
pub const TAGLINE: &str = "A new way to browse";
