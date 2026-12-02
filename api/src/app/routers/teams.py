import json
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import ValidationError
from starlette.datastructures import UploadFile

from app.config import DEFAULT_SCORING
from app.deps import require_team
from app.models import (
    Checkpoint,
    CheckpointTask,
    Game,
    Lobby,
    Submission,
    Team,
    TeamStep,
)
from app.schemas import (
    ClueRequest,
    ClueResultData,
    ClueResultResponse,
    DiscoverRequest,
    DiscoverResultData,
    DiscoverResultResponse,
    FinishResultData,
    FinishResultResponse,
    GamePackResponse,
    LeaderboardEntry,
    LeaderboardResponse,
    SkipTasksRequest,
    SkipTasksResultData,
    SkipTasksResultResponse,
    TaskResultData,
    TaskResultResponse,
    TaskSubmissionJson,
    TeamJoin,
    TeamPublic,
    TeamRegistrationPatch,
    TeamSession,
    TeamSessionCreatedResponse,
    TeamSubmissionItem,
    TeamSubmissionListResponse,
)
from app.services.access_token import generate_access_token, hash_access_token
from app.services.file_store import MAX_PHOTO_BYTES, store_upload
from app.services.transactions import AtomicRoute
from app.services.letter_mask import mask_for_checkpoint
from app.services.realtime import (
    on_route_started,
    on_submission_created,
    on_team_joined,
)
from app.services.route_start import generate_route_for_team, persist_route
from app.services.team_play import (
    assert_current_checkpoint,
    discovery_base,
    evaluate_discovery,
    game_task_base,
    grade_task,
    has_pending_task_photo,
    load_task,
    recompute_story_unlocked,
    submission_by_client_id,
    save_submission_result,
    task_checkpoint,
    task_is_closed,
    utc_now,
    validate_task_payload,
    wrong_task_payload,
)
from app.services.team_finish import (
    assert_finishable,
    count_closed_steps,
    finish_place,
)
from app.services.team_views import (
    build_game_pack,
    team_session,
    team_session_created,
    team_to_public,
)

router = APIRouter(prefix="/teams", tags=["teams"], route_class=AtomicRoute)


async def _lobby_by_join_code(join_code: str) -> Lobby:
    code = join_code.strip().upper()
    lobby = await Lobby.get_or_none(join_code=code)
    if lobby is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "lobby_not_found",
                    "message": "Nie znaleziono lobby.",
                }
            },
        )
    return lobby


def _normalized_name(name: str) -> str:
    return " ".join(name.split()).casefold()


@router.post(
    "/join",
    response_model=TeamSessionCreatedResponse,
    status_code=status.HTTP_201_CREATED,
)
async def join_team(body: TeamJoin) -> TeamSessionCreatedResponse:
    lobby = await _lobby_by_join_code(body.join_code)
    if lobby.status != "waiting":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_joinable",
                    "message": "Do tego lobby nie można już dołączyć.",
                }
            },
        )

    game = await Game.get(id=lobby.game_id)
    checkpoint_count = await Checkpoint.filter(game_id=game.id).count()
    if checkpoint_count < 1:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "game_not_playable",
                    "message": "Gra nie ma punktów — dołączenie niemożliwe.",
                }
            },
        )
    points_to_visit = (
        body.points_to_visit
        if body.points_to_visit is not None
        else checkpoint_count
    )
    if points_to_visit < 1 or points_to_visit > checkpoint_count:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "points_to_visit_out_of_range",
                    "message": "Liczba punktów do odwiedzenia jest poza zakresem gry.",
                }
            },
        )

    norm = _normalized_name(body.team_name)
    teams = await Team.filter(lobby_id=lobby.id)
    for existing in teams:
        if _normalized_name(existing.team_name) != norm:
            continue
        if existing.status in ("kicked", "blocked"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": {
                        "code": "team_name_not_allowed",
                        "message": "Ta nazwa drużyny nie jest dostępna.",
                    }
                },
            )
        if existing.status == "active":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "error": {
                        "code": "team_name_taken",
                        "message": "Nazwa drużyny jest już zajęta.",
                    }
                },
            )

    access_token = generate_access_token()
    team = await Team.create(
        lobby_id=lobby.id,
        team_name=body.team_name.strip(),
        origin=body.origin,
        points_to_visit=points_to_visit,
        access_token_hash=hash_access_token(access_token),
    )
    await on_team_joined(team, lobby)
    return await team_session_created(access_token, team, lobby)


@router.get("/session", response_model=TeamSession)
async def get_session(team: Team = Depends(require_team)) -> TeamSession:
    return await team_session(team)


@router.patch("/registration", response_model=TeamPublic)
async def patch_registration(
    body: TeamRegistrationPatch,
    team: Team = Depends(require_team),
) -> TeamPublic:
    if team.play_status in ("playing", "finished"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "registration_closed",
                    "message": "Rejestracja jest zamknięta.",
                }
            },
        )
    if body.origin is None and body.points_to_visit is None:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "validation_error",
                    "message": "Podaj origin lub points_to_visit.",
                }
            },
        )

    if body.points_to_visit is not None:
        lobby = await Lobby.get(id=team.lobby_id)
        game = await Game.get(id=lobby.game_id)
        count = await Checkpoint.filter(game_id=game.id).count()
        if body.points_to_visit > count:
            raise HTTPException(
                status_code=422,
                detail={
                    "error": {
                        "code": "points_to_visit_out_of_range",
                        "message": "Liczba punktów do odwiedzenia jest poza zakresem gry.",
                    }
                },
            )
        team.points_to_visit = body.points_to_visit

    if body.origin is not None:
        team.origin = body.origin

    await team.save()
    return team_to_public(team)


@router.post("/start", response_model=GamePackResponse)
async def start_route(team: Team = Depends(require_team)) -> GamePackResponse:
    lobby = await Lobby.get(id=team.lobby_id)
    if lobby.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_active",
                    "message": "Lobby nie jest aktywne.",
                }
            },
        )
    if team.play_status == "playing" and team.route:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "route_already_started",
                    "message": "Trasa została już wylosowana.",
                }
            },
        )
    if team.play_status not in ("ready", "playing"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "route_not_ready",
                    "message": "Drużyna nie jest gotowa do startu.",
                }
            },
        )

    game = await Game.get(id=lobby.game_id)
    try:
        route = await generate_route_for_team(team, game.id)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "points_to_visit_out_of_range",
                    "message": "Liczba punktów do odwiedzenia jest poza zakresem gry.",
                }
            },
        ) from None

    await persist_route(team, route)
    await team.refresh_from_db()
    await on_route_started(team, lobby.id)
    return await build_game_pack(team)


@router.get("/game", response_model=GamePackResponse)
async def get_game_pack(team: Team = Depends(require_team)) -> GamePackResponse:
    if team.play_status not in ("playing", "finished") or not team.route:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "route_not_started",
                    "message": "Trasa nie została jeszcze wylosowana.",
                }
            },
        )
    return await build_game_pack(team)


@router.get("/leaderboard", response_model=LeaderboardResponse)
async def leaderboard(team: Team = Depends(require_team)) -> LeaderboardResponse:
    rows = await Team.filter(lobby_id=team.lobby_id, status="active")
    entries: list[LeaderboardEntry] = []
    for row in rows:
        steps = await TeamStep.filter(team_id=row.id)
        closed = sum(
            1
            for s in steps
            if s.discovery_confirmed and (s.story_unlocked or s.tasks_skipped)
        )
        entries.append(
            LeaderboardEntry(
                team_id=row.id,
                team_name=row.team_name,
                score=row.score,
                closed_steps=closed,
                joined_at=row.joined_at,
            )
        )
    entries.sort(key=lambda e: (-e.score, -e.closed_steps, e.joined_at))
    return LeaderboardResponse(data=entries)


@router.post(
    "/checkpoints/{checkpoint_id}/discover",
    response_model=DiscoverResultResponse,
)
async def discover_checkpoint(
    checkpoint_id: UUID,
    body: DiscoverRequest,
    team: Team = Depends(require_team),
) -> DiscoverResultResponse:
    existing = await submission_by_client_id(
        body.client_submission_id, team_id=team.id,
        checkpoint_id=checkpoint_id, kind="discovery",
    )
    if existing and existing.kind == "discovery":
        if existing.response_data:
            return DiscoverResultResponse.model_validate(existing.response_data)
        step_row = await TeamStep.get_or_none(
            team_id=team.id,
            checkpoint_id=checkpoint_id,
        )
        return DiscoverResultResponse(
            data=DiscoverResultData(
                submission_id=existing.id,
                client_submission_id=existing.client_submission_id,
                discovery_confirmed=bool(
                    step_row.discovery_confirmed if step_row else False
                ),
                verification_status=existing.verification_status,  # type: ignore[arg-type]
                discovery_points=existing.points_awarded,
                score=team.score,
            )
        )

    step = await assert_current_checkpoint(team, checkpoint_id)
    if step.story_unlocked:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "checkpoint_locked",
                    "message": "Ten punkt został już zamknięty.",
                }
            },
        )
    if step.discovery_confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "discovery_already_confirmed",
                    "message": "Miejsce zostało już potwierdzone.",
                }
            },
        )

    cp = await Checkpoint.get(id=checkpoint_id)
    if cp.confirm_by == "name" and not body.place_name:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "wrong_task_payload",
                    "message": "Wymagana nazwa miejsca.",
                }
            },
        )

    confirmed = evaluate_discovery(
        cp,
        place_name=body.place_name,
        client_lat=body.client_lat,
        client_lng=body.client_lng,
    )
    base = await discovery_base(team)
    if confirmed:
        step.discovery_confirmed = True
        clue_costs = await Submission.filter(
            team_id=team.id, checkpoint_id=checkpoint_id, kind="clue",
        ).values_list("points_awarded", flat=True)
        # Costs have already reduced Team.score when the clues were bought.
        # The step's discovery_points still needs the net discovery pool so
        # pack/report consumers do not count those penalties a second time.
        step.discovery_points = base + sum(clue_costs)
        await step.save()
        team.score += base
        team.last_synced_at = utc_now()
        await team.save()
        v_status: Literal["auto_accepted", "rejected"] = "auto_accepted"
        points = base
    else:
        v_status = "rejected"
        points = 0

    sub = await Submission.create(
        team_id=team.id,
        checkpoint_id=checkpoint_id,
        kind="discovery",
        client_submission_id=body.client_submission_id,
        captured_at=body.captured_at,
        answer_text=body.place_name,
        client_lat=body.client_lat,
        client_lng=body.client_lng,
        verification_status=v_status,
        points_awarded=points,
    )
    await on_submission_created(sub, team)

    return await save_submission_result(sub, DiscoverResultResponse(
        data=DiscoverResultData(
            submission_id=sub.id,
            client_submission_id=sub.client_submission_id,
            discovery_confirmed=confirmed,
            verification_status=sub.verification_status,  # type: ignore[arg-type]
            discovery_points=step.discovery_points if confirmed else 0,
            score=team.score,
        )
    ))


@router.post(
    "/checkpoints/{checkpoint_id}/clues",
    response_model=ClueResultResponse,
)
async def request_clue(
    checkpoint_id: UUID,
    body: ClueRequest,
    team: Team = Depends(require_team),
) -> ClueResultResponse:
    if team.origin == "visitor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "origin_has_no_clues",
                    "message": "Gość nie ma podpowiedzi.",
                }
            },
        )

    existing = await submission_by_client_id(
        body.client_submission_id, team_id=team.id,
        checkpoint_id=checkpoint_id, kind="clue", clue_index=body.clue_index,
    )
    if existing and existing.kind == "clue":
        if existing.response_data:
            return ClueResultResponse.model_validate(existing.response_data)
        cp = await Checkpoint.get(id=checkpoint_id)
        idx = existing.clue_index or body.clue_index
        data = ClueResultData(
            clues_used=idx,
            points_awarded=existing.points_awarded,
            score=team.score,
        )
        return ClueResultResponse(
            data=_fill_clue_reveal(data, cp, idx),
        )

    step = await assert_current_checkpoint(team, checkpoint_id)
    if step.discovery_confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "discovery_already_confirmed",
                    "message": "Nie można kupić podpowiedzi po odkryciu.",
                }
            },
        )
    if body.clue_index != step.clues_used + 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "clue_out_of_order",
                    "message": "Niewłaściwy indeks podpowiedzi.",
                }
            },
        )

    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    scoring = game.scoring
    cost_key = f"clue_{body.clue_index}_cost"
    cost = int(scoring.get(cost_key, DEFAULT_SCORING.get(cost_key, 0)))
    points = -cost if body.clue_index < 3 else 0

    step.clues_used = body.clue_index
    await step.save()
    team.score += points
    await team.save()

    sub = await Submission.create(
        team_id=team.id,
        checkpoint_id=checkpoint_id,
        kind="clue",
        client_submission_id=body.client_submission_id,
        captured_at=body.captured_at,
        clue_index=body.clue_index,
        verification_status="auto_accepted",
        points_awarded=points,
    )
    await team.refresh_from_db()
    await on_submission_created(sub, team)

    cp = await Checkpoint.get(id=checkpoint_id)
    data = ClueResultData(
        clues_used=step.clues_used,
        points_awarded=points,
        score=team.score,
    )
    data = _fill_clue_reveal(data, cp, body.clue_index)
    return await save_submission_result(sub, ClueResultResponse(data=data))


def _fill_clue_reveal(
    data: ClueResultData,
    cp: Checkpoint,
    clue_index: int,
) -> ClueResultData:
    if clue_index == 1:
        return data.model_copy(
            update={"letter_mask": mask_for_checkpoint(cp.place_name, cp.letter_mask)}
        )
    if clue_index == 2:
        if cp.reveal_as == "route":
            return data.model_copy(
                update={"lat": cp.lat, "lng": cp.lng, "radius_m": cp.radius_m}
            )
        return data.model_copy(update={"place_name": cp.place_name})
    if clue_index == 3:
        return data.model_copy(update={"extra_clue_text": cp.extra_clue_text})
    return data


_SUBMIT_TASK_OPENAPI = {
    "requestBody": {
        "required": True,
        "content": {
            "application/json": {
                "schema": TaskSubmissionJson.model_json_schema(),
            },
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": [
                        "client_submission_id",
                        "captured_at",
                        "client_lat",
                        "client_lng",
                    ],
                    "properties": {
                        "client_submission_id": {
                            "type": "string",
                            "format": "uuid",
                        },
                        "captured_at": {"type": "string", "format": "date-time"},
                        "client_lat": {"type": "number"},
                        "client_lng": {"type": "number"},
                        "answer_text": {"type": "string", "nullable": True},
                        "selected_option_ids": {
                            "type": "array",
                            "items": {"type": "string"},
                            "nullable": True,
                        },
                        "matches": {
                            "type": "array",
                            "items": {"type": "object"},
                            "nullable": True,
                        },
                        "photo": {"type": "string", "format": "binary"},
                    },
                },
            },
        },
    },
}


@router.post(
    "/checkpoints/{checkpoint_id}/tasks/{task_id}/submissions",
    response_model=TaskResultResponse,
    openapi_extra=_SUBMIT_TASK_OPENAPI,
)
async def submit_task(
    checkpoint_id: UUID,
    task_id: UUID,
    request: Request,
    team: Team = Depends(require_team),
) -> TaskResultResponse:
    content_type = request.headers.get("content-type", "").lower()
    payload: TaskSubmissionJson
    photo_bytes: bytes | None = None
    photo_content_type: str | None = None

    try:
        if "multipart/form-data" in content_type:
            async with request.form(max_files=1, max_fields=10, max_part_size=MAX_PHOTO_BYTES) as form:
                photo_upload = form.get("photo")
                values = {key: form.get(key) for key in (
                    "client_submission_id", "captured_at", "client_lat", "client_lng", "answer_text",
                )}
                values["selected_option_ids"] = _parse_id_list(form.get("selected_option_ids"))
                values["matches"] = _parse_matches(form.get("matches"))
                payload = TaskSubmissionJson.model_validate(values)
                if isinstance(photo_upload, UploadFile):
                    photo_bytes = await photo_upload.read(MAX_PHOTO_BYTES + 1)
                    photo_content_type = photo_upload.content_type or "application/octet-stream"
        elif "application/json" in content_type:
            raw = await request.json()
            payload = TaskSubmissionJson.model_validate(raw)
        else:
            wrong_task_payload("Użyj application/json albo multipart/form-data.")
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail={"error": {"code": "invalid_json", "message": "Niepoprawna składnia JSON."}}) from exc
    except (ValueError, TypeError, KeyError, ValidationError) as exc:
        raise HTTPException(
            status_code=422,
            detail={"error": {"code": "wrong_task_payload", "message": "Nieprawidłowe pola zgłoszenia zadania."}},
        ) from exc

    existing = await submission_by_client_id(
        payload.client_submission_id, team_id=team.id,
        checkpoint_id=checkpoint_id, kind="task", task_id=task_id,
    )
    if existing:
        if existing.response_data:
            return TaskResultResponse.model_validate(existing.response_data)
        story = False
        step_row = await TeamStep.get_or_none(team_id=team.id, checkpoint_id=checkpoint_id)
        if step_row:
            story = step_row.story_unlocked
        return TaskResultResponse(
            data=TaskResultData(
                submission_id=existing.id,
                client_submission_id=existing.client_submission_id,
                verification_status=existing.verification_status,  # type: ignore[arg-type]
                points_awarded=existing.points_awarded,
                score=team.score,
                story_unlocked=story,
            )
        )

    step = await task_checkpoint(team, checkpoint_id, task_id)
    if not step.discovery_confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "discovery_required",
                    "message": "Najpierw potwierdź odkrycie miejsca.",
                }
            },
        )
    if step.tasks_skipped:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "tasks_already_skipped",
                    "message": "Zadania zostały pominięte.",
                }
            },
        )

    task = await load_task(checkpoint_id, task_id)
    validate_task_payload(task, payload, has_photo=photo_bytes is not None)
    earlier_tasks = await CheckpointTask.filter(checkpoint_id=checkpoint_id, order__lt=task.order)
    for earlier in earlier_tasks:
        if not await task_is_closed(team.id, checkpoint_id, earlier.id):
            raise HTTPException(status_code=409, detail={"error": {"code": "task_locked", "message": "Najpierw ukończ wcześniejsze zadanie punktu."}})
    if await has_pending_task_photo(team.id, checkpoint_id, task_id):
        raise HTTPException(
            status_code=409,
            detail={"error": {"code": "submission_pending", "message": "Zdjęcie oczekuje na akceptację."}},
        )
    if await task_is_closed(team.id, checkpoint_id, task_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "task_already_completed",
                    "message": "Zadanie zostało już zaliczone.",
                }
            },
        )
    cp = await Checkpoint.get(id=checkpoint_id)

    if task.task_type == "photo_upload":
        if not photo_bytes:
            raise HTTPException(
                status_code=422,
                detail={
                    "error": {
                        "code": "wrong_task_payload",
                        "message": "Wymagany plik zdjęcia.",
                    }
                },
            )
        upload = await store_upload(photo_bytes, photo_content_type or "image/jpeg")
        v_status, _ = grade_task(
            task.task_type,
            task.task_config,
            answer_text=None,
            selected_option_ids=None,
            matches=None,
            client_lat=payload.client_lat,
            client_lng=payload.client_lng,
            cp_lat=cp.lat,
            cp_lng=cp.lng,
            cp_radius_m=cp.radius_m,
        )
        task_base = await game_task_base(team)
        points = task_base if v_status == "auto_accepted" else 0
        sub = await Submission.create(
            team_id=team.id,
            checkpoint_id=checkpoint_id,
            task_id=task_id,
            kind="task",
            client_submission_id=payload.client_submission_id,
            captured_at=payload.captured_at,
            client_lat=payload.client_lat,
            client_lng=payload.client_lng,
            photo_file_id=upload.id,
            photo_content_type=upload.content_type,
            photo_byte_size=upload.byte_size,
            verification_status=v_status,
            points_awarded=points,
        )
        if points:
            team.score += points
            team.last_synced_at = utc_now()
            await team.save()
    else:
        v_status, _ = grade_task(
            task.task_type,
            task.task_config,
            answer_text=payload.answer_text,
            selected_option_ids=payload.selected_option_ids,
            matches=payload.matches,
            client_lat=payload.client_lat,
            client_lng=payload.client_lng,
            cp_lat=cp.lat,
            cp_lng=cp.lng,
            cp_radius_m=cp.radius_m,
        )
        task_base = await game_task_base(team)
        points = task_base if v_status == "auto_accepted" else 0
        sub = await Submission.create(
            team_id=team.id,
            checkpoint_id=checkpoint_id,
            task_id=task_id,
            kind="task",
            client_submission_id=payload.client_submission_id,
            captured_at=payload.captured_at,
            client_lat=payload.client_lat,
            client_lng=payload.client_lng,
            answer_text=payload.answer_text,
            selected_option_ids=payload.selected_option_ids,
            matches=payload.matches,
            verification_status=v_status,
            points_awarded=points,
        )
        if points:
            team.score += points
            team.last_synced_at = utc_now()
            await team.save()

    story_unlocked = await recompute_story_unlocked(team, step)
    await team.refresh_from_db()
    await step.refresh_from_db()
    await on_submission_created(sub, team, story_unlocked=story_unlocked)

    return await save_submission_result(sub, TaskResultResponse(
        data=TaskResultData(
            submission_id=sub.id,
            client_submission_id=sub.client_submission_id,
            verification_status=sub.verification_status,  # type: ignore[arg-type]
            points_awarded=sub.points_awarded,
            score=team.score,
            story_unlocked=story_unlocked,
        )
    ))


def _parse_id_list(raw) -> list[str] | None:
    if raw is None:
        return None
    parsed = json.loads(raw)
    if not isinstance(parsed, list) or any(not isinstance(item, str) for item in parsed):
        raise ValueError("selected_option_ids musi być listą tekstów")
    return parsed


def _parse_matches(raw) -> list[dict[str, str]] | None:
    if raw is None:
        return None
    parsed = json.loads(raw)
    if not isinstance(parsed, list):
        raise ValueError("matches musi być listą")
    return parsed


@router.post(
    "/checkpoints/{checkpoint_id}/skip-tasks",
    response_model=SkipTasksResultResponse,
)
async def skip_checkpoint_tasks(
    checkpoint_id: UUID,
    body: SkipTasksRequest,
    team: Team = Depends(require_team),
) -> SkipTasksResultResponse:
    existing = await submission_by_client_id(
        body.client_submission_id, team_id=team.id,
        checkpoint_id=checkpoint_id, kind="task", skip=True,
    )
    if existing:
        if existing.response_data:
            return SkipTasksResultResponse.model_validate(existing.response_data)
        step = await TeamStep.get_or_none(
            team_id=team.id,
            checkpoint_id=checkpoint_id,
        )
        return SkipTasksResultResponse(
            data=SkipTasksResultData(
                score=team.score,
                tasks_skipped=bool(step.tasks_skipped if step else False),
                story_unlocked=bool(step.story_unlocked if step else False),
                points_awarded=existing.points_awarded,
            )
        )

    step = await assert_current_checkpoint(team, checkpoint_id)
    if step.tasks_skipped:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "tasks_already_skipped",
                    "message": "Zadania zostały już pominięte.",
                }
            },
        )
    if not step.discovery_confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "skip_not_available",
                    "message": "Najpierw potwierdź odkrycie miejsca.",
                }
            },
        )

    cp = await Checkpoint.get(id=checkpoint_id)
    tasks = await cp.tasks.all()
    open_tasks = [
        t
        for t in tasks
        if not await task_is_closed(team.id, checkpoint_id, t.id)
    ]
    if not open_tasks:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "skip_not_available",
                    "message": "Brak zadań do pominięcia.",
                }
            },
        )

    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    skip_cost = int(
        game.scoring.get("task_skip_cost", DEFAULT_SCORING["task_skip_cost"])
    )
    points = -skip_cost

    step.tasks_skipped = True
    step.story_unlocked = True
    await step.save()
    team.score += points
    team.last_synced_at = utc_now()
    await team.save()
    await _maybe_advance_index_after_skip(team, step)

    sub = await Submission.create(
        team_id=team.id,
        checkpoint_id=checkpoint_id,
        kind="task",
        client_submission_id=body.client_submission_id,
        captured_at=body.captured_at,
        verification_status="auto_accepted",
        points_awarded=points,
        answer_text="__skip_tasks__",
    )
    await team.refresh_from_db()
    await on_submission_created(sub, team, story_unlocked=True)

    return await save_submission_result(sub, SkipTasksResultResponse(
        data=SkipTasksResultData(
            score=team.score,
            tasks_skipped=True,
            story_unlocked=True,
            points_awarded=points,
        )
    ))


async def _maybe_advance_index_after_skip(team: Team, step: TeamStep) -> None:
    if step.position == team.current_index and team.current_index < len(team.route) - 1:
        team.current_index += 1
        await team.save()


@router.post("/finish", response_model=FinishResultResponse)
async def finish_team(team: Team = Depends(require_team)) -> FinishResultResponse:
    if team.play_status == "finished":
        closed = await count_closed_steps(team.id)
        place = await finish_place(team)
        return FinishResultResponse(
            data=FinishResultData(
                play_status="finished",
                score=team.score,
                place=place,
                closed_steps=closed,
            )
        )

    if team.play_status != "playing":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "team_not_allowed",
                    "message": "Gra nie jest w toku.",
                }
            },
        )

    await assert_finishable(team)
    team.play_status = "finished"
    team.last_synced_at = utc_now()
    await team.save()

    closed = await count_closed_steps(team.id)
    place = await finish_place(team)
    return FinishResultResponse(
        data=FinishResultData(
            play_status="finished",
            score=team.score,
            place=place,
            closed_steps=closed,
        )
    )


@router.get("/submissions", response_model=TeamSubmissionListResponse)
async def list_team_submissions(
    team: Team = Depends(require_team),
) -> TeamSubmissionListResponse:
    rows = await Submission.filter(team_id=team.id).order_by("-submitted_at")
    data = [
        TeamSubmissionItem(
            id=row.id,
            kind=row.kind,
            checkpoint_id=row.checkpoint_id,
            task_id=row.task_id,
            client_submission_id=row.client_submission_id,
            verification_status=row.verification_status,
            points_awarded=row.points_awarded,
            submitted_at=row.submitted_at,
        )
        for row in rows
    ]
    return TeamSubmissionListResponse(data=data)
