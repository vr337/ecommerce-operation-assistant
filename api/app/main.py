import uvicorn
from api.app.api.routers import health
from api.app.core.config import get_settings
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

if __name__ == "__main__":
    uvicorn.run(app,host="127.0.0.1",port=8000,reload=True)