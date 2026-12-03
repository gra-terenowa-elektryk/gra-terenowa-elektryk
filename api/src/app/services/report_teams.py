from collections import defaultdict
from datetime import datetime
from uuid import UUID

from app.models import Submission, Team, TeamStep
from app.services.team_finish import count_closed_steps


def _origin_label(origin: str) -> str:
    if origin == "resident":
        return "Mieszkaniec"
    if origin == "visitor":
        return "Gość"
    return origin


def _team_status_label(status: str) -> str:
    if status == "active":
        return "Aktywna"
    if status == "kicked":
        return "Wyrzucona"
    if status == "blocked":
        return "Zablokowana"
    return status


def _play_status_label(play_status: str) -> str:
    labels = {
        "lobby": "Poczekalnia",
        "ready": "Gotowa",
        "playing": "W grze",
        "finished": "Zakończona",
    }
    return labels.get(play_status, play_status)


def _step_stats(steps: list[dict]) -> dict[str, int]:
    return {
        "discovered_steps": sum(s["discovery_confirmed"] for s in steps),
        "skipped_steps": sum(s["tasks_skipped"] for s in steps),
        "clues_used": sum(s["clues_used"] for s in steps),
    }


def _task_stats(tasks: list[dict]) -> dict[str, int]:
    return {
        "task_submissions": len(tasks),
        "accepted_tasks": sum(
            t["verification_status"] in {"accepted", "auto_accepted"} for t in tasks
        ),
        "rejected_tasks": sum(t["verification_status"] == "rejected" for t in tasks),
        "pending_photos": sum(
            t["verification_status"] == "pending" and t["photo_file_id"] is not None
            for t in tasks
        ),
    }


async def build_team_report_rows(teams: list[Team]) -> list[dict]:
    if not teams:
        return []

    team_ids = [team.id for team in teams]
    steps_by_team: dict[UUID, list[dict]] = defaultdict(list)
    for row in await TeamStep.filter(team_id__in=team_ids).values(
        "team_id",
        "discovery_confirmed",
        "story_unlocked",
        "tasks_skipped",
        "clues_used",
    ):
        steps_by_team[row["team_id"]].append(row)

    tasks_by_team: dict[UUID, list[dict]] = defaultdict(list)
    for row in await Submission.filter(team_id__in=team_ids, kind="task").values(
        "team_id", "verification_status", "photo_file_id"
    ):
        tasks_by_team[row["team_id"]].append(row)

    closed_by_team: dict[UUID, int] = {}
    for team in teams:
        closed_by_team[team.id] = await count_closed_steps(team.id)

    ranked: list[tuple[int, int, datetime, UUID]] = []
    for team in teams:
        if team.status != "active":
            continue
        closed = closed_by_team[team.id]
        ranked.append((-team.score, -closed, team.joined_at, team.id))
    ranked.sort()
    place_by_team = {
        team_id: index for index, (_, _, _, team_id) in enumerate(ranked, start=1)
    }

    rows: list[dict] = []
    for team in sorted(teams, key=lambda row: row.joined_at):
        step_stats = _step_stats(steps_by_team[team.id])
        task_stats = _task_stats(tasks_by_team[team.id])
        closed_steps = closed_by_team[team.id]
        place = place_by_team.get(team.id)
        rows.append(
            {
                "team_id": team.id,
                "team_name": team.team_name,
                "origin": _origin_label(team.origin),
                "status": _team_status_label(team.status),
                "play_status": _play_status_label(team.play_status),
                "score": team.score,
                "closed_steps": closed_steps,
                "points_to_visit": team.points_to_visit,
                "place": place,
                "joined_at": team.joined_at,
                "last_synced_at": team.last_synced_at,
                **step_stats,
                **task_stats,
            }
        )
    return rows