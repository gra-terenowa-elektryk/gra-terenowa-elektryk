from tortoise import fields, migrations
from tortoise.migrations import operations as ops


class Migration(migrations.Migration):
    dependencies = [("models", "0002_submission_response")]

    operations = [
        ops.AddField(
            model_name="Lobby",
            name="points_to_visit",
            field=fields.IntField(null=True),
        ),
    ]
