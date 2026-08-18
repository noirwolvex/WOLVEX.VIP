from fastapi import FastAPI

app = FastAPI(title="NOIR-WOLVEX AI", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"service": "noir-wolvex-ai", "status": "ok"}
