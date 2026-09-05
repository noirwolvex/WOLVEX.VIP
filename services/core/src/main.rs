use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, HeaderName, HeaderValue, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use reqwest::Client;
use serde::Serialize;
use std::{env, net::SocketAddr, sync::Arc, time::Duration};
use tokio::net::TcpListener;
use tower::limit::ConcurrencyLimitLayer;
use tower_governor::{governor::GovernorConfigBuilder, GovernorLayer};
use tower_http::{
    compression::CompressionLayer,
    cors::CorsLayer,
    limit::RequestBodyLimitLayer,
    set_header::SetResponseHeaderLayer,
    timeout::TimeoutLayer,
    trace::TraceLayer,
};
use tracing_subscriber::EnvFilter;

#[derive(Clone)]
struct AppState {
    http: Client,
    supabase_url: String,
    supabase_key: String,
}

#[derive(Serialize)]
struct Health {
    service: &'static str,
    status: &'static str,
    security: &'static str,
    rate_limit: &'static str,
    profile_proxy: &'static str,
}

async fn health() -> Json<Health> {
    Json(Health {
        service: "noir-wolvex-core",
        status: "ok",
        security: "hardened",
        rate_limit: "enabled",
        profile_proxy: "enabled",
    })
}

async fn profile_proxy(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let authorization = match headers.get(header::AUTHORIZATION).and_then(|value| value.to_str().ok()) {
        Some(value) if value.starts_with("Bearer ") => value,
        _ => return StatusCode::UNAUTHORIZED.into_response(),
    };

    if id.len() < 8 || id.len() > 64 || !id.bytes().all(|byte| byte.is_ascii_hexdigit() || byte == b'-') {
        return StatusCode::BAD_REQUEST.into_response();
    }

    let url = format!(
        "{}/rest/v1/profiles?id=eq.{}&select=id,username,display_name,avatar_url,bio",
        state.supabase_url.trim_end_matches('/'),
        id
    );

    let upstream = match state
        .http
        .get(url)
        .header("apikey", &state.supabase_key)
        .header(header::AUTHORIZATION, authorization)
        .send()
        .await
    {
        Ok(response) => response,
        Err(error) => {
            tracing::error!(%error, "profile upstream request failed");
            return StatusCode::BAD_GATEWAY.into_response();
        }
    };

    let status = upstream.status();
    let body = match upstream.bytes().await {
        Ok(body) => body,
        Err(error) => {
            tracing::error!(%error, "profile upstream body read failed");
            return StatusCode::BAD_GATEWAY.into_response();
        }
    };

    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "application/json")
        .body(body.into())
        .unwrap_or_else(|_| StatusCode::BAD_GATEWAY.into_response())
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("noir_wolvex_core=info,tower_http=info")),
        )
        .init();

    let supabase_url = env::var("SUPABASE_URL").expect("SUPABASE_URL is required");
    let supabase_key = env::var("SUPABASE_PUBLISHABLE_KEY").expect("SUPABASE_PUBLISHABLE_KEY is required");
    let allowed_origin = env::var("RUST_ALLOWED_ORIGIN")
        .unwrap_or_else(|_| "http://localhost:5173".to_owned());
    let allowed_origin = HeaderValue::from_str(&allowed_origin).expect("invalid RUST_ALLOWED_ORIGIN");

    let http = Client::builder()
        .timeout(Duration::from_secs(10))
        .pool_max_idle_per_host(16)
        .build()
        .expect("failed to create HTTP client");

    let state = Arc::new(AppState {
        http,
        supabase_url,
        supabase_key,
    });

    // 20 requests/second per client with a burst of 40.
    // This is enforced in the Rust layer before application work is executed.
    let governor_conf = GovernorConfigBuilder::default()
        .per_second(20)
        .burst_size(40)
        .use_headers()
        .finish()
        .expect("invalid rate-limit configuration");

    let cors = CorsLayer::new()
        .allow_origin(allowed_origin)
        .allow_methods([Method::GET])
        .allow_headers([header::AUTHORIZATION]);

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/profile/{id}", get(profile_proxy))
        .with_state(state)
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .layer(CompressionLayer::new())
        .layer(RequestBodyLimitLayer::new(2 * 1024 * 1024))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            Duration::from_secs(15),
        ))
        .layer(ConcurrencyLimitLayer::new(256))
        .layer(SetResponseHeaderLayer::overriding(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::X_FRAME_OPTIONS,
            HeaderValue::from_static("DENY"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::REFERRER_POLICY,
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("permissions-policy"),
            HeaderValue::from_static("camera=(), microphone=(), geolocation=()"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static("default-src 'none'; frame-ancestors 'none'; base-uri 'none'"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::STRICT_TRANSPORT_SECURITY,
            HeaderValue::from_static("max-age=31536000; includeSubDomains"),
        ))
        .layer(GovernorLayer::new(governor_conf));

    let port = env::var("PORT")
        .ok()
        .and_then(|value| value.parse().ok())
        .unwrap_or(8080);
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
