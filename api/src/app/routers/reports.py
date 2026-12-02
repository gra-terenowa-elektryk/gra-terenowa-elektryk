"""Zagregowane dane do sprawozdania: bez nazw drużyn, zdjęć i współrzędnych."""

import csv
import io
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from tortoise.transactions import in_transaction

from app.deps import require_admin
from app.models import Checkpoint, Game, Lobby, Submission, Team, TeamStep

router = APIRouter(prefix="/lobbies", tags=["reports"])


class ReportTeams(BaseModel):
    registered: int
    active: int
    finished: int
    resident: int
    visitor: int


class ReportActivity(BaseModel):
    discovered_steps: int
    closed_steps: int
    skipped_steps: int
    clues_used: int
    task_submissions: int
    accepted_tasks: int
    rejected_tasks: int
    pending_photos: int


class LobbyReport(BaseModel):
    generated_at: datetime
    lobby_id: UUID
    game_title: str
    status: str
    started_at: datetime | None
    finished_at: datetime | None
    checkpoint_count: int
    teams: ReportTeams
    activity: ReportActivity
    note: str


async def build_report(lobby_id: UUID) -> LobbyReport:
    async with in_transaction():
        lobby = await Lobby.get_or_none(id=lobby_id)
        if lobby is None:
            raise HTTPException(404, detail={"error": {"code": "not_found", "message": "Nie znaleziono lobby."}})
        game = await Game.get(id=lobby.game_id)
        teams = await Team.filter(lobby_id=lobby.id).values("id", "status", "play_status", "origin")
        team_ids = [team["id"] for team in teams]
        steps = await TeamStep.filter(team_id__in=team_ids).values(
            "discovery_confirmed", "story_unlocked", "tasks_skipped", "clues_used"
        ) if team_ids else []
        tasks = await Submission.filter(team_id__in=team_ids, kind="task").values(
            "verification_status", "photo_file_id"
        ) if team_ids else []
        return LobbyReport(
            generated_at=datetime.now(timezone.utc), lobby_id=lobby.id,
            game_title=game.title, status=lobby.status,
            started_at=lobby.started_at, finished_at=lobby.finished_at,
            checkpoint_count=await Checkpoint.filter(game_id=game.id).count(),
            teams=ReportTeams(
                registered=len(teams), active=sum(t["status"] == "active" for t in teams),
                finished=sum(t["status"] == "active" and t["play_status"] == "finished" for t in teams),
                resident=sum(t["origin"] == "resident" for t in teams),
                visitor=sum(t["origin"] == "visitor" for t in teams),
            ),
            activity=ReportActivity(
                discovered_steps=sum(s["discovery_confirmed"] for s in steps),
                closed_steps=sum(s["discovery_confirmed"] and (s["story_unlocked"] or s["tasks_skipped"]) for s in steps),
                skipped_steps=sum(s["tasks_skipped"] for s in steps),
                clues_used=sum(s["clues_used"] for s in steps),
                task_submissions=len(tasks),
                accepted_tasks=sum(t["verification_status"] in {"accepted", "auto_accepted"} for t in tasks),
                rejected_tasks=sum(t["verification_status"] == "rejected" for t in tasks),
                pending_photos=sum(t["verification_status"] == "pending" and t["photo_file_id"] is not None for t in tasks),
            ),
            note="Stan serwera w chwili eksportu. Drużyna nie oznacza liczby osób. "
            "Dane offline mogą dotrzeć później; zgłoszenia to próby, a nie unikalne zadania. "
            "Aktywność obejmuje także drużyny wykluczone. Eksport nie zawiera danych usuniętych drużyn.",
        )


@router.get("/{lobby_id}/report", response_model=LobbyReport)
async def get_report(lobby_id: UUID, _: None = Depends(require_admin)) -> LobbyReport:
    return await build_report(lobby_id)


def _spreadsheet_safe(value: object) -> str:
    text = str(value) if value is not None else ""
    # Excel i LibreOffice interpretują również formuły poprzedzone białymi znakami.
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


@router.get("/{lobby_id}/report.csv", response_class=Response,
            responses={200: {"content": {"text/csv": {"schema": {"type": "string"}}}}})
async def download_report(lobby_id: UUID, _: None = Depends(require_admin)) -> Response:
    report = await build_report(lobby_id)
    output = io.StringIO(newline="")
    writer = csv.writer(output, delimiter=";")
    writer.writerow(["Wskaźnik", "Wartość"])
    rows = [
        ("Wygenerowano (UTC)", report.generated_at.isoformat()),
        ("Identyfikator rozgrywki", report.lobby_id), ("Gra", report.game_title),
        ("Status", report.status),
        ("Początek (UTC)", report.started_at.isoformat() if report.started_at else ""),
        ("Zamknięcie lobby (UTC)", report.finished_at.isoformat() if report.finished_at else ""),
        ("Punkty na trasie gry", report.checkpoint_count),
        ("Zarejestrowane drużyny", report.teams.registered), ("Aktywne drużyny", report.teams.active),
        ("Drużyny z oficjalnie zakończoną grą", report.teams.finished),
        ("Drużyny mieszkańców", report.teams.resident), ("Drużyny gości", report.teams.visitor),
        ("Potwierdzone odkrycia", report.activity.discovered_steps),
        ("Zamknięte kroki trasy", report.activity.closed_steps),
        ("Pominięte zestawy zadań", report.activity.skipped_steps),
        ("Wykorzystane podpowiedzi", report.activity.clues_used),
        ("Wysłane próby zadań", report.activity.task_submissions),
        ("Zaliczone próby", report.activity.accepted_tasks),
        ("Odrzucone próby", report.activity.rejected_tasks),
        ("Zdjęcia oczekujące na ocenę", report.activity.pending_photos), ("Uwagi", report.note),
    ]
    writer.writerows((label, _spreadsheet_safe(value)) for label, value in rows)
    return Response(content=("\ufeff" + output.getvalue()).encode("utf-8"),
                    media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="raport-{lobby_id}.csv"'})
