from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.api import health

app = FastAPI(title="Wani")
app.include_router(health.router, prefix="/api")

# Serve the built frontend (one process). Skipped in dev, when dist/ doesn't exist.
_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")
