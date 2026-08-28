use axum::{routing::get, Json, Router};
use http::{header, HeaderValue, StatusCode};
use serde::Serialize;
use std::{env, net::SocketAddr, time::Duration};
use tokio::net::TcpListener;
use tower::limit::ConcurrencyLimitLayer;
use tower_governor::{governor::GovernorConfigBuilder, GovernorLayer};
use tower_http::{
    compression::CompressionLayer,
    limit::RequestBodyLimitLayer,
    set_header::SetResponseHeaderLayer,
    timeout::TimeoutLayer,
    trace::TraceLayer,
};
use tracing_subscriber::EnvFilter;

#[derive(Serialize)]
struct Health {
    service: &'static str,
    status: &'static str,
    security: &'static str,
    rate_limit: &'static str,
}

async fn health() -> Json<Health> {
    Json(Health {
        service: "noir-wolvex-core",
        status: "ok",
        security: "hardened",
        rate_limit: "enabled",
    })
}

fn header(name: header::HeaderName, value: &'static str) -> SetResponseHeaderLayer<HeaderValue> {
    SetResponseHeaderLayer::overriding(name, HeaderValue::from_static(value))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("noir_wolvex_core=info,tower_http=info")),
        )
        .init();

    // Security-first limits: 2 MiB request bodies, 15s request timeout,
    // and bounded concurrent work prevent oversized/slow request abuse.
    let governor_conf = GovernorConfigBuilder::default()
        .per_second(20)
        .burst_size(40)
        .use_headers()
        .finish()
        .expect("invalid rate-limit configuration");

    let app = Router::new()
        .route("/health", get(health))
        .layer(TraceLayer::new_for_http())
        .layer(CompressionLayer::new())
        .layer(RequestBodyLimitLayer::new(2 * 1024 * 1024))
        .layer(TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, Duration::from_secs(15)))
        .layer(ConcurrencyLimitLayer::new(256))
        .layer(header(header::X_CONTENT_TYPE_OPTIONS, "nosniff"))
        .layer(header(header::X_FRAME_OPTIONS, "DENY"))
        .layer(header(header::REFERRER_POLICY, "strict-origin-when-cross-origin"))
        .layer(header(header::PERMISSIONS_POLICY, "camera=(), microphone=(), geolocation=()"))
        .layer(header(
            header::CONTENT_SECURITY_POLICY,
            "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        ))
        .layer(header(
            header::STRICT_TRANSPORT_SECURITY,
            "max-age=31536000; includeSubDomains",
        ))
        .layer(GovernorLayer::new(governor_conf));

    let port = env::var("PORT").ok().and_then(|value| value.parse().ok()).unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = TcpListener::bind(addr).await.expect("bind failed");

    tracing::info!(%addr, "NOIR-WOLVEX Rust core listening");
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .expect("server failed");
}
