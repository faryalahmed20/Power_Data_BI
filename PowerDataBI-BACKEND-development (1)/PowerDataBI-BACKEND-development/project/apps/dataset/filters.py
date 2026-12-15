"""
Dataset filters for API endpoints
"""

from django_filters import rest_framework as filters
from apps.dataset.models import Dataset


class DatasetFilter(filters.FilterSet):
    """
    Filter class for Dataset model with comprehensive filtering options
    """

    # File name search
    file_name = filters.CharFilter(field_name="file_name", lookup_expr="icontains")

    # File type filter
    file_type = filters.ChoiceFilter(
        field_name="file_type",
        choices=[
            ("csv", "CSV"),
            ("xlsx", "XLSX"),
            ("xls", "XLS"),
            ("json", "JSON"),
        ],
    )

    # Dashboard filter (ManyToMany)
    dashboard = filters.NumberFilter(field_name="dashboard__id")
    dashboard_name = filters.CharFilter(
        field_name="dashboard__title", lookup_expr="icontains"
    )

    # Ingestion status filter
    ingestion_status = filters.ChoiceFilter(
        field_name="ingestion_status",
        choices=[
            ("pending", "Pending"),
            ("analyzing", "Analyzing Structure"),
            ("extracting", "Extracting Data"),
            ("enriching", "Enriching Metadata"),
            ("completed", "Completed"),
            ("failed", "Failed"),
        ],
    )

    # Preprocessed filter
    is_preprocessed = filters.BooleanFilter(field_name="is_preprocessed")

    # Date range filters for created_at
    created_at_after = filters.DateTimeFilter(
        field_name="created_at", lookup_expr="gte"
    )
    created_at_before = filters.DateTimeFilter(
        field_name="created_at", lookup_expr="lte"
    )
    created_at_range = filters.DateFromToRangeFilter(field_name="created_at")

    # Date range filters for updated_at
    updated_at_after = filters.DateTimeFilter(
        field_name="updated_at", lookup_expr="gte"
    )
    updated_at_before = filters.DateTimeFilter(
        field_name="updated_at", lookup_expr="lte"
    )
    updated_at_range = filters.DateFromToRangeFilter(field_name="updated_at")

    # # Date range filters for ingestion_started_at
    # ingestion_started_after = filters.DateTimeFilter(
    #     field_name="ingestion_started_at", lookup_expr="gte"
    # )
    # ingestion_started_before = filters.DateTimeFilter(
    #     field_name="ingestion_started_at", lookup_expr="lte"
    # )
    # ingestion_started_range = filters.DateFromToRangeFilter(
    #     field_name="ingestion_started_at"
    # )

    # # Date range filters for ingestion_completed_at
    # ingestion_completed_after = filters.DateTimeFilter(
    #     field_name="ingestion_completed_at", lookup_expr="gte"
    # )
    # ingestion_completed_before = filters.DateTimeFilter(
    #     field_name="ingestion_completed_at", lookup_expr="lte"
    # )
    # ingestion_completed_range = filters.DateFromToRangeFilter(
    #     field_name="ingestion_completed_at"
    # )

    # Source type filter
    source_type = filters.CharFilter(field_name="source_type", lookup_expr="iexact")

    # Description search
    description = filters.CharFilter(field_name="description", lookup_expr="icontains")

    class Meta:
        model = Dataset
        fields = []
