from uuid import UUID

from app.models import Checkpoint, Game, Lobby, Submission, Team, TeamStep
from app.schemas import (
    GamePackData,
    GamePackResponse,
    GamePackStep,
    GamePackTask,
    GamePackTaskState,
    LobbyTeamView,
    TeamPublic,
    TeamSession,
    TeamSessionCreatedData,
    TeamSessionCreatedResponse,
)
from app.services.letter_mask import mask_for_checkpoint


def team_to_public(team: Team) -> TeamPublic:
    return TeamPublic(
        id=team.id,
        team_name=team.team_name,
        origin=team.origin,  # type: ignore[arg-type]
        points_to_visit=team.points_to_visit,
        status=team.status,  # type: ignore[arg-type]
        play_status=team.play_status,  # type: ignore[arg-type]
        score=team.score,
        current_index=team.current_index,
    )


async def lobby_team_view(lobby: Lobby) -> LobbyTeamView:
    game = await Game.get(id=lobby.game_id)
    return LobbyTeamView(
        id=lobby.id,
        status=lobby.status,  # type: ignore[arg-type]
        game_title=game.title,
        welcome_text=game.welcome_text,
        rules_text=game.rules_text,
    )


async def team_session_created(
    access_token: str,
    team: Team,
    lobby: Lobby,
) -> TeamSessionCreatedResponse:
    return TeamSessionCreatedResponse(
        data=TeamSessionCreatedData(
            access_token=access_token,
            team=team_to_public(team),
            lobby=await lobby_team_view(lobby),
        )
    )


async def team_session(team: Team) -> TeamSession:
    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    checkpoint_count = await Checkpoint.filter(game_id=game.id).count()
    return TeamSession(
        team=team_to_public(team),
        lobby=await lobby_team_view(lobby),
        checkpoint_count=checkpoint_count,
    )


def pack_task_config(task_type: str, config: dict) -> dict:
    match task_type:
        case "text_input":
            return {
                "accepted_answers": config.get("accepted_answers", []),
                "case_sensitive": config.get("case_sensitive", False),
                "trim": config.get("trim", True),
            }
        case "single_choice":
            return {
                "options": config.get("options", []),
                "correct_option_id": config.get("correct_option_id", ""),
            }
        case "multi_choice":
            return {
                "options": config.get("options", []),
                "correct_option_ids": config.get("correct_option_ids", []),
                "scoring": config.get("scoring", "all_or_nothing"),
            }
        case "matching":
            return {"pairs": config.get("pairs", [])}
        case "photo_upload":
            return {
                "requires_admin_approval": config.get(
                    "requires_admin_approval",
                    True,
                ),
                "allow_gallery": config.get("allow_gallery", True),
                "hint": config.get("hint", ""),
            }
        case "gps_only":
            return {
                "auto_complete_on_enter": config.get(
                    "auto_complete_on_enter",
                    True,
                ),
            }
        case _:
            return {}


async def build_game_pack(team: Team) -> GamePackResponse:
    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    scoring = game.scoring

    steps_out: list[GamePackStep] = []
    step_rows = await TeamStep.filter(team_id=team.id).order_by("position")

    for step in step_rows:
        cp = await Checkpoint.get(id=step.checkpoint_id)
        tasks = await cp.tasks.all().order_by("order")
        task_items = [
            GamePackTask(
                id=t.id,
                order=t.order,
                prompt=t.prompt,
                task_type=t.task_type,
                task_config=pack_task_config(t.task_type, t.task_config),
            )
            for t in tasks
        ]
        submissions = await Submission.filter(
            team_id=team.id, checkpoint_id=cp.id, kind="task", task_id__isnull=False,
        ).order_by("submitted_at", "id")
        latest = {row.task_id: row for row in submissions}
        task_states = [
            GamePackTaskState(
                task_id=task_id,
                verification_status=row.verification_status,
                points_awarded=row.points_awarded,
                review_note=row.review_note,
            )
            for task_id, row in latest.items()
        ]
        steps_out.append(
            GamePackStep(
                position=step.position,
                checkpoint_id=cp.id,
                place_name=cp.place_name,
                clue_text=cp.clue_text,
                story_text=cp.story_text,
                extra_clue_text=cp.extra_clue_text,
                letter_mask=mask_for_checkpoint(cp.place_name, cp.letter_mask),
                confirm_by=cp.confirm_by,  # type: ignore[arg-type]
                reveal_as=cp.reveal_as,  # type: ignore[arg-type]
                lat=cp.lat,
                lng=cp.lng,
                radius_m=cp.radius_m,
                clues_used=step.clues_used,
                discovery_confirmed=step.discovery_confirmed,
                discovery_points=step.discovery_points,
                tasks_skipped=step.tasks_skipped,
                story_unlocked=step.story_unlocked,
                tasks=task_items,
                task_states=task_states,
            )
        )

    return GamePackResponse(
        data=GamePackData(
            team=team_to_public(team),
            scoring=scoring,
            steps=steps_out,
        )
    )
