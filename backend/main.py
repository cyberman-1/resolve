"""Resolve local web application."""

import os
import re
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import config
from backend.database import SessionLocal, init_db
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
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
app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=4)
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
    request.state.nonce = secrets.token_urlsafe(24)
    response = await call_next(request)
    response.headers.update(
        {
            "Content-Security-Policy": f"default-src 'self'; style-src 'self' 'nonce-{request.state.nonce}'; script-src 'self' 'nonce-{request.state.nonce}'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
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
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT id FROM meetings LIMIT 1"))
    except SQLAlchemyError:
        raise HTTPException(503, "Check database availability.") from None
    return {"status": "healthy", "app": config.APP_TITLE, "version": config.APP_VERSION}


@app.get("/design.js", include_in_schema=False)
def design_script():
    if os.getenv("RESOLVE_DEV") != "1":
        raise HTTPException(404)
    return FileResponse(config.BASE_DIR / "dev/design.js", media_type="text/javascript")


@app.api_route("/design", methods=["GET", "HEAD"], include_in_schema=False)
@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
@app.api_route("/app", methods=["GET", "HEAD"], include_in_schema=False)
def page(request: Request):
    """Inline trusted page styles and initial theme without relaxing CSP.

    Static hosts can serve the same templates with ordinary resource links.
    """
    root = config.BASE_DIR / "frontend"
    nonce = request.state.nonce
    template = "index.html" if request.url.path == "/" else "app.html"
    path = root / template
    if request.url.path == "/design":
        if os.getenv("RESOLVE_DEV") != "1":
            raise HTTPException(404)
        path = config.BASE_DIR / "dev/design.html"
    html = path.read_text(encoding="utf8")

    def style(match):
        css = (root / match[1]).read_text(encoding="utf8")
        css = css.replace("url(../", "url(/assets/")
        return f'<style nonce="{nonce}">{css}</style>'

    html = re.sub(r'<link rel="stylesheet" href="/([^"]+)" */?>', style, html)
    theme = (root / "js/theme.js").read_text(encoding="utf8")
    html = html.replace(
        '<script src="/js/theme.js"></script>',
        f'<script nonce="{nonce}">{theme}</script>',
    )
    return HTMLResponse(html)


@app.get("/source", include_in_schema=False)
def source():
    return FileResponse(config.BASE_DIR / "README.md", media_type="text/plain")


@app.get("/changelog", include_in_schema=False)
def changelog():
    return FileResponse(config.BASE_DIR / "CHANGELOG.md", media_type="text/plain")


app.mount("/", StaticFiles(directory=config.BASE_DIR / "frontend", html=True))
