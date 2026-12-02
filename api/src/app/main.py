from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from tortoise.contrib.fastapi import register_tortoise

from app.config import DATABASE_URL, UPLOAD_DIR
from app.routers import checkpoints, games, lobbies, submissions, tasks, teams, uploads, ws

app = FastAPI(title="Gra terenowa")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

register_tortoise(
    app,
    db_url=DATABASE_URL,
    modules={"models": ["app.models"]},
    generate_schemas=True,
    add_exception_handlers=True,
)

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