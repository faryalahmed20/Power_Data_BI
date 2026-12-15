from django.db import migrations


def create_backup_table(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("""
            CREATE TABLE IF NOT EXISTS dataset_file_backup (
                dataset_id BIGINT PRIMARY KEY
                REFERENCES dataset(id) ON DELETE CASCADE,
                file_content BYTEA NOT NULL
            )
        """)


class Migration(migrations.Migration):

    dependencies = [
        ("dataset", "0007_dataset_suggested_queries"),
    ]

    operations = [
        migrations.RunPython(
            create_backup_table,
            reverse_code=migrations.RunPython.noop,
        ),
    ]
