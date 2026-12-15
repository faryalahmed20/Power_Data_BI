from django.contrib import admin
from django.utils.html import format_html
from apps.dataset.models import Dataset, DataSchema, ColumnMetadata, DataRecord


# Register your models here.
@admin.register(Dataset)
class DatasetAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dataset_title",
        "file_name",
        "business",
        "dashboard_count",
        "is_preprocessed",
        "colored_ingestion_status",
        "created_at",
    ]
    list_filter = [
        "dataset_title",
        "is_preprocessed",
        "ingestion_status",
        "created_at",
        "dashboard__title",
    ]
    search_fields = [
        "dataset_title",
        "business__business_name",
        "dashboard__title",
    ]
    ordering = ["-created_at"]

    fieldsets = (
        (
            "File Information",
            {
                "fields": (
                    "dataset_title",
                    "file_name",
                    "file_type",
                    "storage_path",
                    "source_type",
                    "description",
                )
            },
        ),
        (
            "Data",
            {
                "fields": ("metadata", "data", "is_preprocessed"),
                "classes": ("collapse",),
            },
        ),
        (
            "Ingestion Tracking",
            {
                "fields": (
                    "ingestion_status",
                    "ingestion_error",
                    "ingestion_started_at",
                    "ingestion_completed_at",
                ),
                "classes": ("collapse",),
            },
        ),
        ("Relationships", {"fields": ("business", "dashboard")}),
        ("Timestamps", {"fields": ("created_at",), "classes": ("collapse",)}),
        (
            "Suggested Queries",
            {
                "fields": ("suggested_queries", "suggested_dashboard_queries"),
                "classes": ("collapse",),
            },
        ),
    )

    readonly_fields = ["created_at", "ingestion_started_at", "ingestion_completed_at"]

    def dashboard_count(self, obj):
        """Display count of associated dashboards"""
        return obj.dashboard.count()

    dashboard_count.short_description = "Dashboards"

    def colored_ingestion_status(self, obj):
        """Display ingestion status with color coding"""
        colors = {
            "pending": "#FF9800",  # Orange
            "analyzing": "#2196F3",  # Blue
            "extracting": "#00BCD4",  # Cyan
            "enriching": "#9C27B0",  # Purple
            "completed": "#4CAF50",  # Green
            "failed": "#F44336",  # Red
        }
        color = colors.get(obj.ingestion_status, "#757575")  # Gray as default

        return format_html(
            '<span style="color: {}; font-weight: bold; padding: 4px 8px; border-radius: 4px; background-color: {}22;">{}</span>',
            color,
            color,
            obj.get_ingestion_status_display(),
        )

    colored_ingestion_status.short_description = "Ingestion Status"
    colored_ingestion_status.admin_order_field = "ingestion_status"


@admin.register(DataSchema)
class DataSchemaAdmin(admin.ModelAdmin):
    list_display = ["id", "dataset", "record_count", "confidence_score", "created_at"]
    list_filter = ["created_at"]
    search_fields = ["dataset__file_name"]
    ordering = ["-created_at"]
    readonly_fields = ["created_at"]


@admin.register(ColumnMetadata)
class ColumnMetadataAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "schema",
        "column_name",
        "data_type",
        "semantic_role",
        "column_index",
    ]
    list_filter = ["data_type", "semantic_role"]
    search_fields = ["column_name", "original_label"]
    ordering = ["schema", "column_index"]
    readonly_fields = ["created_at"]


@admin.register(DataRecord)
class DataRecordAdmin(admin.ModelAdmin):
    list_display = ["id", "dataset", "row_index", "created_at"]
    list_filter = ["dataset", "created_at"]
    search_fields = ["dataset__file_name"]
    ordering = ["dataset", "row_index"]
    readonly_fields = ["created_at"]
