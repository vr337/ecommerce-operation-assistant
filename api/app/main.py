import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routers import promotion_links, products, auth, health, stores, users, workspace, model_settings
from app.core.config import get_settings, API_DIR

settings = get_settings()
app = FastAPI(title=settings.app_name)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(health.router)
for route in [model_settings,auth, products, promotion_links, stores, users, workspace]:
    app.include_router(route.router, prefix="/api/v1")

uploads_dir = API_DIR / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/upload", StaticFiles(directory=uploads_dir), name="upload")
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

if __name__ == '__main__':
    print("Hello from api!")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)

# 启动：uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
