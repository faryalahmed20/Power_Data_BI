"""Loads an uploaded dataset file into a pandas DataFrame."""

import os
from io import BytesIO

import pandas as pd
from django.apps import apps
from django.db import connection
from rest_framework.exceptions import PermissionDenied


FILE_FIELDS = (
    "storage_path",
    "file",
    "file_path",
    "path",
    "upload",
    "document",
)


def load_dataframe(business_id, dataset_id):
    try:
        Dataset = apps.get_model("dataset", "Dataset")
    except LookupError:
        raise ValueError(
            "Dataset model not found: check app label/model name in loader.py"
        )

    try:
        ds = Dataset.objects.get(pk=dataset_id)
    except Dataset.DoesNotExist:
        raise LookupError(f"Dataset {dataset_id} not found")

    # Verify business ownership
    if hasattr(ds, "business_id") and ds.business_id != business_id:
        raise PermissionDenied(
            "This dataset does not belong to your business"
        )

    # Find dataset file
    f = next(
        (getattr(ds, n) for n in FILE_FIELDS if getattr(ds, n, None)),
        None,
    )

    if f is None:
        raise ValueError(
            "Could not find the file field on Dataset."
        )

    path = getattr(f, "path", None) or str(f)

    # Use local file when available
    source = path

    # Load PostgreSQL backup if local file is missing
    if not os.path.isfile(path):
        if connection.vendor != "postgresql":
            raise FileNotFoundError(
                "Dataset file is unavailable."
            )

        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT file_content
                FROM dataset_file_backup
                WHERE dataset_id = %s
                """,
                [ds.pk],
            )
            row = cursor.fetchone()

        if not row or not row[0]:
            raise FileNotFoundError(
                "Dataset file and database backup are unavailable."
            )

        source = BytesIO(bytes(row[0]))

    # Read Excel files
    if str(path).lower().endswith((".xlsx", ".xlsm", ".xls")):
        return pd.read_excel(source)

    # Read CSV files
    return pd.read_csv(source)