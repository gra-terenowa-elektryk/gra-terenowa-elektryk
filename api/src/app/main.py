from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from tortoise.contrib.fastapi import RegisterTortoise, tortoise_exception_handlers

from app.config import TORTOISE_ORM, UPLOAD_DIR
from app.tortoise_migrate import apply_pending_migrations
from app.routers import checkpoints, games, lobbies, submissions, tasks, teams, uploads, ws


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with RegisterTortoise(app, config=TORTOISE_ORM):
        await apply_pending_migrations(TORTOISE_ORM)
        yield


app = FastAPI(title="Gra terenowa", lifespan=lifespan)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

for exc_cls, handler in tortoise_exception_handlers().items():
    app.add_exception_handler(exc_cls, handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    details = []
    for err in exc.errors():
        loc = err.get("loc", ())
        field = ".".join(str(part) for part in loc if part != "body")
        details.append(
            {
                "field": field or "body",
                "message": err.get("msg", "Niepoprawna wartość"),
                "code": err.get("type", "validation_error"),
            }
        )
    return JSONResponse(
        status_code=400,
        content={
            "error": {
                "code": "validation_error",
                "message": "Request validation failed",
                "details": details,
            }
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(
    _request: Request,
    exc: HTTPException,
) -> JSONResponse:
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": "error",
                "message": str(exc.detail),
            }
        },
    )


app.include_router(games.router, prefix="/api/v1")
app.include_router(checkpoints.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(lobbies.games_router, prefix="/api/v1")
app.include_router(lobbies.lobby_router, prefix="/api/v1")
app.include_router(submissions.lobby_submissions_router, prefix="/api/v1")
app.include_router(submissions.submission_actions_router, prefix="/api/v1")
app.include_router(uploads.router, prefix="/api/v1")
app.include_router(teams.router, prefix="/api/v1")
app.include_router(ws.router, prefix="/api/v1")