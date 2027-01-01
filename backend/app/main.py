from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import Base, engine
from app.models import classroom as _classroom_models  # noqa: F401 - register classroom tables
from app.models import user as _user_models  # noqa: F401 - register user/otp tables
from app.routers.auth import router as auth_router
from app.routers.classroom import router as classroom_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure Postgres schemas (`materials`, `assignments`) and tables exist on startup."""
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS materials"))
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS assignments"))
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="EduFlow API",
    description="Backend API for the EduFlow Ed-Tech Platform.",
    version="0.2.0",
    lifespan=lifespan,
)

allowed_origins = list(
    {settings.frontend_origin, "http://localhost:5173", "http://127.0.0.1:5173"}
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(classroom_router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok"}
