use axum::{routing::get, Json, Router};
use serde::Serialize;

#[derive(Serialize)]
struct Health {
    service: &'static str,
    status: &'static str,
}

async fn health() -> Json<Health> {
    Json(Health { service: "noir-wolvex-core", status: "ok" })
}

#[tokio::main]
async fn main() {
    let app = Router::new().route("/health", get(health));
    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080").await.expect("bind failed");
    println!("NOIR-WOLVEX core listening on http://{}", listener.local_addr().unwrap());
    axum::serve(listener, app).await.expect("server failed");
}
