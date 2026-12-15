"""Loads an uploaded dataset file into a pandas DataFrame."""
import os

import pandas as pd
from django.apps import apps
from rest_framework.exceptions import PermissionDenied

FILE_FIELDS = ("storage_path", "file", "file_path", "path", "upload", "document")


def load_dataframe(business_id, dataset_id):
    try:
        Dataset = apps.get_model("dataset", "Dataset")
    except LookupError:
        raise ValueError("Dataset model not found: check app label/model name in loader.py")

    try:
        ds = Dataset.objects.get(pk=dataset_id)
    except Dataset.DoesNotExist:
        raise LookupError(f"Dataset {dataset_id} not found")

    # make sure the dataset belongs to this business
    if hasattr(ds, "business_id") and ds.business_id != business_id:
        raise PermissionDenied("This dataset does not belong to your business")

    f = next((getattr(ds, n) for n in FILE_FIELDS if getattr(ds, n, None)), None)
    if f is None:
        raise ValueError(
            "Could not find the file field on Dataset. Add its name to FILE_FIELDS in loader.py"
        )
    path = getattr(f, "path", None) or str(f)
    if not os.path.exists(path):
        raise FileNotFoundError(f"File not found on disk: {path}")

    if path.lower().endswith((".xlsx", ".xlsm", ".xls")):
        return pd.read_excel(path)
    return pd.read_csv(path)
