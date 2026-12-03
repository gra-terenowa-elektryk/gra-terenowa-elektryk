from uuid import UUID

from app.models import Checkpoint, CheckpointTask, Submission, Team


def _kind_label(kind: str, answer_text: str | None) -> str:
    if kind == "discovery":
        return "Odkrycie"
    if kind == "clue":
        return "Podpowiedź"
    if kind == "task":
        if answer_text == "__skip_tasks__":
            return "Pominięcie zadań"
        return "Zadanie"
    return kind


def _verification_label(status: str) -> str:
    labels = {
        "pending": "Oczekuje",
        "accepted": "Zaakceptowane",
        "auto_accepted": "Zaakceptowane automatycznie",
        "rejected": "Odrzucone",
    }
    return labels.get(status, status)


def _format_answer(
    *,
    answer_text: str | None,
    selected_option_ids: list[str] | None,
    matches: list | None,
    photo_file_id: UUID | None,
) -> str:
    parts: list[str] = []
    if photo_file_id is not None:
        parts.append("[zdjęcie]")
    if selected_option_ids:
        parts.append(", ".join(selected_option_ids))
    if matches:
        pairs = []
        for item in matches:
            if not isinstance(item, dict):
                continue
            left = item.get("left", item.get("id", "?"))
            right = item.get("right", item.get("match", "?"))
            pairs.append(f"{left} → {right}")
        if pairs:
            parts.append("; ".join(pairs))
    if answer_text:
        if answer_text == "__skip_tasks__":
            parts.append("Pominięto zestaw zadań")
        elif answer_text not in parts:
            parts.append(answer_text)
    return " | ".join(parts)


async def build_submission_report_rows(teams: list[Team]) -> list[dict]:
    if not teams:
        return []

    team_ids = [team.id for team in teams]
    team_names = {team.id: team.team_name for team in teams}
    submissions = await Submission.filter(team_id__in=team_ids).order_by(
        "submitted_at",
        "id",
    )
    if not submissions:
        return []

    checkpoint_ids = {row.checkpoint_id for row in submissions}
    task_ids = {row.task_id for row in submissions if row.task_id is not None}

    checkpoint_names: dict[UUID, str] = {}
    if checkpoint_ids:
        for row in await Checkpoint.filter(id__in=checkpoint_ids).values("id", "place_name"):
            checkpoint_names[row["id"]] = row["place_name"]

    task_prompts: dict[UUID, str] = {}
    if task_ids:
        for row in await CheckpointTask.filter(id__in=task_ids).values("id", "prompt"):
            task_prompts[row["id"]] = row["prompt"]

    rows: list[dict] = []
    for row in submissions:
        rows.append(
            {
                "team_id": row.team_id,
                "team_name": team_names[row.team_id],
                "kind": _kind_label(row.kind, row.answer_text),
                "checkpoint_name": checkpoint_names.get(row.checkpoint_id, ""),
                "task_prompt": task_prompts.get(row.task_id, "") if row.task_id else "",
                "answer": _format_answer(
                    answer_text=row.answer_text,
                    selected_option_ids=row.selected_option_ids,
                    matches=row.matches,
                    photo_file_id=row.photo_file_id,
                ),
                "verification_status": _verification_label(row.verification_status),
                "points_awarded": row.points_awarded,
                "submitted_at": row.submitted_at,
                "review_note": row.review_note or "",
            }
        )
    return rows