"""Resolve local web application."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import config
from backend.database import init_db
from backend.routers import ai, dashboard, meetings


@asynccontextmanager
async def lifespan(app):
    init_db()
    ai.recover()
    yield


app = FastAPI(
    title=config.APP_TITLE,
    description=config.SUBTITLE,
    version=config.APP_VERSION,
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
)
origins = ["http://localhost:8000", "http://127.0.0.1:8000"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


@app.middleware("http")
async def protect(request: Request, call_next):
    origin = request.headers.get("origin")
    if (
        request.method not in ("GET", "HEAD", "OPTIONS")
        and origin
        and origin not in origins + [str(request.base_url).rstrip("/")]
    ):
        return JSONResponse({"detail": "Local requests only"}, 403)
    if int(request.headers.get("content-length", 0)) > 2_100_000:
        return JSONResponse({"detail": "Upload must be under 2 MB"}, 413)
    response = await call_next(request)
    response.headers.update(
        {
            "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
        }
    )
    return response


for router in (meetings.router, ai.router, dashboard.router):
    app.include_router(router, prefix=config.API_PREFIX)


@app.get("/health")
def health_check():
    return {"status": "healthy", "app": config.APP_TITLE, "version": config.APP_VERSION}


@app.api_route("/app", methods=["GET", "HEAD"], include_in_schema=False)
def workspace():
    return FileResponse(config.BASE_DIR / "frontend" / "app.html")


app.mount("/", StaticFiles(directory=config.BASE_DIR / "frontend", html=True))
