from app.models import Checkpoint, CheckpointTask, Submission, Team
from app.schemas import SubmissionAdminSchema


async def submission_to_admin(row: Submission) -> SubmissionAdminSchema:
    team = await row.team
    cp = await Checkpoint.get_or_none(id=row.checkpoint_id)
    checkpoint_name = cp.place_name if cp else "—"

    task_prompt: str | None = None
    task_type: str | None = None
    if row.task_id:
        task = await CheckpointTask.get_or_none(id=row.task_id)
        if task:
            task_prompt = task.prompt
            task_type = task.task_type

    photo_url: str | None = None
    if row.photo_file_id:
        photo_url = f"/api/v1/uploads/{row.photo_file_id}"

    return SubmissionAdminSchema(
        id=row.id,
        team_id=team.id,
        team_name=team.team_name,
        checkpoint_id=row.checkpoint_id,
        checkpoint_name=checkpoint_name,
        task_id=row.task_id,
        task_prompt=task_prompt,
        task_type=task_type,
        kind=row.kind,
        verification_status=row.verification_status,  # type: ignore[arg-type]
        photo_url=photo_url,
        photo_content_type=row.photo_content_type,
        points_awarded=row.points_awarded,
        review_note=row.review_note or "",
        submitted_at=row.submitted_at,
        reviewed_at=row.reviewed_at,
        client_submission_id=row.client_submission_id,
        captured_at=row.captured_at,
        answer_text=row.answer_text,
        selected_option_ids=row.selected_option_ids,
        matches=row.matches,
    )


async def team_ids_for_lobby(lobby_id) -> list:
    teams = await Team.filter(lobby_id=lobby_id)
    return [t.id for t in teams]
