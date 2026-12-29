import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pathlib import Path

from starlette.staticfiles import StaticFiles

from app.api.routes.ai import router as ai_router
from app.api.routes.auth import router as auth_router
from app.api.routes.avatars import router as avatars_router
from app.api.routes.board import router as board_router
from app.api.routes.foods import router as foods_router
from app.api.routes.gamification import router as gamification_router
from app.api.routes.gyms import router as gyms_router
from app.api.routes.health import router as health_router
from app.api.routes.meals import router as meals_router
from app.api.routes.three_d import router as three_d_router
from app.api.routes.user import router as user_router
from app.api.routes.workouts import router as workouts_router
from app.core.config import settings
from app.middleware.tenant import GymIsolationMiddleware
from app.services.keep_alive import start_keep_alive, stop_keep_alive

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("app")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Pings our own public URL so Render's free plan never puts the API to sleep
    keep_alive_task = start_keep_alive()
    try:
        yield
    finally:
        await stop_keep_alive(keep_alive_task)


app = FastAPI(
    lifespan=lifespan,
    title="Multi-Gym AI Nutrition SaaS API",
    version="1.0.0",
    # Hide interactive docs in production
    docs_url=None if settings.IS_PRODUCTION else "/docs",
    redoc_url=None,
    openapi_url=None if settings.IS_PRODUCTION else "/openapi.json",
)

# The mobile app doesn't use CORS. Only browser origins listed in CORS_ORIGINS are allowed.
# Auth uses a bearer header, not cookies, so credentials are never needed.
if settings.CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

app.add_middleware(GymIsolationMiddleware)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Log the details, never send them to the client
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "internal_error"})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # Log which fields failed (no values, they can hold personal data) so app bugs show up in the logs
    fields = [f"{'.'.join(str(p) for p in e.get('loc', ()))}:{e.get('type')}" for e in exc.errors()[:10]]
    logger.warning("422 on %s %s: %s", request.method, request.url.path, ", ".join(fields))
    return await request_validation_exception_handler(request, exc)


app.include_router(health_router, prefix="/health", tags=["health"])
app.include_router(auth_router, prefix="/auth", tags=["auth"])
app.include_router(gyms_router, prefix="/gyms", tags=["gyms"])
app.include_router(meals_router, prefix="/meals", tags=["meals"])
app.include_router(foods_router, prefix="/foods", tags=["foods"])
app.include_router(ai_router, prefix="/ai", tags=["ai"])
app.include_router(user_router, prefix="/user", tags=["user"])
app.include_router(gamification_router, prefix="/gamification", tags=["gamification"])
app.include_router(avatars_router, prefix="/avatars", tags=["avatars"])
app.include_router(board_router, prefix="/board", tags=["board"])
app.include_router(workouts_router, prefix="/workouts", tags=["workouts"])
app.include_router(three_d_router, prefix="/3d", tags=["3d"])


class CachedStatic(StaticFiles):
    """Exercise photos and videos never change under the same name, so phones may keep them."""

    async def get_response(self, path, scope):
        # The 3D files go out only through /3d, which obeys THREE_D_ENABLED
        if path.replace("\\", "/").lstrip("/").split("/", 1)[0] == "3d":
            raise HTTPException(status_code=404)
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=2592000, immutable"
        return response


# Exercise library media (built by scripts/build_exercise_library.py; credits in media/exercises/CREDITS.md)
MEDIA_DIR = Path(__file__).resolve().parent.parent / "media"
if MEDIA_DIR.is_dir():
    app.mount("/media", CachedStatic(directory=MEDIA_DIR), name="media")
