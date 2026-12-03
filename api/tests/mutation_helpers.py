def game_mutation_body(body: dict) -> dict:
    return body["game"]


def checkpoint_mutation_body(body: dict) -> dict:
    return body["checkpoint"]


def task_mutation_body(body: dict) -> dict:
    return body["task"]


def task_list_mutation_body(body: dict) -> list[dict]:
    return body["data"]