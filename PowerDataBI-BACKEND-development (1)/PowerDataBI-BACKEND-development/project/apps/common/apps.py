from django.apps import AppConfig


class CommonConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.common"

    def ready(self):
        from django.db.backends.signals import connection_created

        def enable_wal_mode(sender, connection, **kwargs):
            """
            Enable WAL journal mode for SQLite.
            WAL allows one writer + multiple concurrent readers without blocking,
            eliminating "database is locked" errors under concurrent Django + Celery writes.
            Has no effect on non-SQLite backends.
            """
            if connection.vendor == "sqlite":
                connection.cursor().execute("PRAGMA journal_mode=WAL;")
                connection.cursor().execute("PRAGMA synchronous=NORMAL;")  # safe with WAL

        connection_created.connect(enable_wal_mode)
