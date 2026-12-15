from django.contrib import admin
from django import forms
from django.utils.html import format_html
from apps.dashboard.models.dashboard import Dashboard
from apps.dashboard.models.visual_themes import VisualTheme
from apps.dashboard.models.graphs import Graphs
from apps.dashboard.models.dashboard_prompt_history import DashboardPromptHistory
from apps.dashboard.models.graph_edit_prompt_history import GraphEditPromptHistory
from apps.dashboard.models.ai_analysis_result import AIAnalysisResult
from apps.dashboard.models.trend_analyzer_question import TrendAnalyzerQuestion
from apps.dashboard.models.causal_analysis_result import CausalAnalysisResult
from apps.dashboard.models.executive_summary import ExecutiveSummary
from apps.dashboard.models.activity_logging.dashboard.activity_log import (
    DashboardActivityLog,
)
from apps.dashboard.models.activity_logging.dashboard.activity_type import (
    DashboardActivityType,
)
from apps.dashboard.models.activity_logging.dashboard.activity_type_category import (
    DashboardActivityTypeCategory,
)
from apps.dashboard.models.activity_logging.graphs.activity_log import GraphsActivityLog
from apps.dashboard.models.activity_logging.graphs.activity_type import (
    GraphsActivityType,
)
from apps.dashboard.models.activity_logging.graphs.activity_type_category import (
    GraphsActivityTypeCategory,
)
from apps.dataset.models import Dataset
from apps.dataset.models.schema import ColumnMetadata


class CausalAnalysisResultAdminForm(forms.ModelForm):
    class Meta:
        model = CausalAnalysisResult
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        # Start with no columns until a dataset is determined.
        self.fields["column"].queryset = ColumnMetadata.objects.none()

        dataset_id = self.data.get("dataset")
        if dataset_id:
            try:
                dataset_id = int(dataset_id)
                self.fields["column"].queryset = ColumnMetadata.objects.filter(
                    schema__dataset_id=dataset_id
                ).order_by("column_name")
            except (TypeError, ValueError):
                pass
        elif self.instance and self.instance.pk and self.instance.dataset_id:
            self.fields["column"].queryset = ColumnMetadata.objects.filter(
                schema__dataset_id=self.instance.dataset_id
            ).order_by("column_name")


# ============================================
# VISUAL THEME ADMIN
# ============================================


@admin.register(VisualTheme)
class VisualThemeAdmin(admin.ModelAdmin):
    list_display = ["id", "theme_name"]
    search_fields = ["theme_name"]
    ordering = ["theme_name"]
    list_per_page = 25

    fieldsets = (("Theme Info", {"fields": ("theme_name", "config")}),)


# ============================================
# DASHBOARD ADMIN
# ============================================


class DatasetInline(admin.TabularInline):
    """Inline admin for managing datasets linked to a dashboard"""

    model = Dataset.dashboard.through
    extra = 1
    verbose_name = "Linked Dataset"
    verbose_name_plural = "Linked Datasets"
    autocomplete_fields = ["dataset"]

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "dataset":
            # Get the dashboard from the request if available
            if request.resolver_match and request.resolver_match.kwargs.get(
                "object_id"
            ):
                dashboard_id = request.resolver_match.kwargs["object_id"]
                try:
                    dashboard = Dashboard.objects.get(pk=dashboard_id)
                    # Filter datasets to show only those from the same business
                    kwargs["queryset"] = Dataset.objects.filter(
                        business=dashboard.business
                    )
                except Dashboard.DoesNotExist:
                    pass
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(Dashboard)
class DashboardAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "title",
        "business",
        "visibility",
        "dataset_count",
        "graph_count",
        "created_by",
        "last_modified_by",
        "created_at",
        "updated_at",
    ]
    list_filter = ["visibility", "created_at", "updated_at", "business"]
    search_fields = ["title", "description", "business__business_name"]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"
    list_per_page = 25
    autocomplete_fields = ["business", "theme"]

    fieldsets = (
        (
            "Dashboard Info",
            {"fields": ("title", "description", "context_summary", "visibility")},
        ),
        (
            "Relationships",
            {"fields": ("business", "theme", "created_by", "last_modified_by")},
        ),
        (
            "Timestamps",
            {"fields": ("created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )

    readonly_fields = ["created_at", "updated_at", "dataset_count", "graph_count"]
    inlines = [DatasetInline]

    def dataset_count(self, obj):
        """Display the number of datasets linked to this dashboard"""
        count = obj.datasets.count()
        return count

    dataset_count.short_description = "Datasets"

    def graph_count(self, obj):
        """Display the number of graphs in this dashboard"""
        count = obj.graphs.count()
        return count

    graph_count.short_description = "Graphs"


# ============================================
# GRAPH ADMIN
# ============================================


@admin.register(Graphs)
class GraphAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "title",
        "graph_type",
        "colored_status",
        "dashboard",
        "created_by",
        "processing_time",
        "created_at",
        "updated_at",
    ]
    list_filter = [
        "status",
        "graph_type",
        "dashboard",
        "created_at",
        "updated_at",
        "processing_started_at",
        "processing_completed_at",
    ]
    search_fields = ["title", "description", "query", "dashboard__title", "task_id"]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"
    list_per_page = 25
    autocomplete_fields = ["dashboard", "created_by", "updated_by"]

    fieldsets = (
        (
            "Graph Information",
            {
                "fields": (
                    "title",
                    "description",
                    "query",
                    "graph_type",
                    "status",
                    "task_id",
                )
            },
        ),
        (
            "Processing Details",
            {
                "fields": (
                    "processing_started_at",
                    "processing_completed_at",
                    "processing_duration",
                    "error_message",
                ),
                "classes": ("collapse",),
            },
        ),
        (
            "Agent Response",
            {"fields": ("agent_response",), "classes": ("collapse",)},
        ),
        (
            "Visualization Spec",
            {"fields": ("vega_spec", "layout_config"), "classes": ("collapse",)},
        ),
        ("Relationships", {"fields": ("dashboard", "created_by", "updated_by")}),
        (
            "Timestamps",
            {"fields": ("created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )

    readonly_fields = [
        "created_at",
        "updated_at",
        "processing_duration",
        "processing_started_at",
        "processing_completed_at",
    ]

    def colored_status(self, obj):
        """Display status with color coding"""
        colors = {
            "pending": "#FFA500",  # Orange
            "processing": "#007BFF",  # Blue
            "completed": "#28A745",  # Green
            "failed": "#DC3545",  # Red
        }
        color = colors.get(obj.status, "#6C757D")  # Gray as default
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px; font-weight: bold;">{}</span>',
            color,
            obj.get_status_display(),
        )

    colored_status.short_description = "Status"

    def processing_time(self, obj):
        """Display processing duration in human-readable format"""
        if obj.processing_duration:
            if obj.processing_duration < 60:
                return f"{obj.processing_duration:.2f}s"
            else:
                minutes = int(obj.processing_duration // 60)
                seconds = obj.processing_duration % 60
                return f"{minutes}m {seconds:.2f}s"
        return "-"

    processing_time.short_description = "Processing Time"


# ============================================
# PROMPT HISTORY ADMIN
# ============================================


@admin.register(DashboardPromptHistory)
class DashboardPromptHistoryAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dashboard",
        "user",
        "prompt_preview",
        "response_graph",
        "executed_at",
    ]
    list_filter = ["executed_at", "dashboard", "user"]
    search_fields = ["prompt_text", "dashboard__title", "user__email", "user__username"]
    ordering = ["-executed_at"]
    date_hierarchy = "executed_at"
    list_per_page = 25
    autocomplete_fields = ["dashboard", "user", "response_graph"]

    fieldsets = (
        ("Prompt Info", {"fields": ("prompt_text",)}),
        ("Context", {"fields": ("dashboard", "user", "response_graph")}),
        ("Timestamps", {"fields": ("executed_at",), "classes": ("collapse",)}),
    )

    readonly_fields = ["executed_at"]

    def prompt_preview(self, obj):
        """Display first 100 characters of prompt"""
        if obj.prompt_text:
            preview = obj.prompt_text[:100]
            if len(obj.prompt_text) > 100:
                preview += "..."
            return preview
        return "-"

    prompt_preview.short_description = "Prompt Preview"


@admin.register(GraphEditPromptHistory)
class GraphEditPromptHistoryAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "graph",
        "user",
        "prompt_preview",
        "colored_status",
        "conversation_info",
        "has_changes",
        "error_preview",
        "executed_at",
    ]
    list_filter = ["edit_status", "executed_at", "graph__dashboard", "user"]
    search_fields = [
        "prompt_text",
        "graph__title",
        "user__email",
        "user__username",
        "dialog_id",
        "query_id",
    ]
    ordering = ["-executed_at"]
    date_hierarchy = "executed_at"
    list_per_page = 25
    autocomplete_fields = ["graph", "user"]

    fieldsets = (
        ("Edit Info", {"fields": ("prompt_text", "edit_status", "error_message")}),
        (
            "NL4DV Conversation",
            {
                "fields": ("dialog_id", "query_id", "nl4dv_response"),
                "classes": ("collapse",),
            },
        ),
        (
            "Visualization States",
            {
                "fields": ("old_visualization", "new_visualization"),
                "classes": ("collapse",),
            },
        ),
        ("Context", {"fields": ("graph", "user")}),
        ("Timestamps", {"fields": ("executed_at",), "classes": ("collapse",)}),
    )

    readonly_fields = ["executed_at"]

    def prompt_preview(self, obj):
        """Display first 80 characters of prompt"""
        if obj.prompt_text:
            preview = obj.prompt_text[:80]
            if len(obj.prompt_text) > 80:
                preview += "..."
            return preview
        return "-"

    prompt_preview.short_description = "Prompt"

    def colored_status(self, obj):
        """Display edit status with color coding"""
        colors = {
            "pending": "#FFA500",  # Orange
            "processing": "#007BFF",  # Blue
            "completed": "#28A745",  # Green
            "failed": "#DC3545",  # Red
        }
        color = colors.get(obj.edit_status, "#6C757D")  # Gray as default
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px; font-weight: bold;">{}</span>',
            color,
            obj.edit_status.upper(),
        )

    colored_status.short_description = "Status"

    def conversation_info(self, obj):
        """Display conversation dialog and query IDs"""
        if obj.dialog_id and obj.query_id:
            return format_html(
                '<span style="font-family: monospace; background: #f0f0f0; padding: 2px 6px; border-radius: 3px;">D:{} Q:{}</span>',
                obj.dialog_id,
                obj.query_id,
            )
        return format_html('<span style="color: gray;">-</span>')

    conversation_info.short_description = "Conversation"

    def has_changes(self, obj):
        """Indicate if visualization was changed"""
        if obj.old_visualization and obj.new_visualization:
            return format_html(
                '<span style="color: green; font-weight: bold;">✓ Modified</span>'
            )
        return format_html('<span style="color: gray;">-</span>')

    has_changes.short_description = "Changes"

    def error_preview(self, obj):
        """Display error message preview for failed edits"""
        if obj.edit_status == "failed" and obj.error_message:
            preview = obj.error_message[:50]
            if len(obj.error_message) > 50:
                preview += "..."
            return format_html(
                '<span style="color: #DC3545; font-size: 0.9em;" title="{}">{}</span>',
                obj.error_message,
                preview,
            )
        return format_html('<span style="color: gray;">-</span>')

    error_preview.short_description = "Error"


# ============================================
# ACTIVITY LOGGING ADMIN
# ============================================


@admin.register(DashboardActivityTypeCategory)
class DashboardActivityTypeCategoryAdmin(admin.ModelAdmin):
    list_display = ["id", "category_name", "code_name", "created_at"]
    list_filter = ["created_at"]
    search_fields = ["category_name", "code_name"]
    ordering = ["category_name"]
    readonly_fields = ["created_at"]
    list_per_page = 25

    fieldsets = (
        ("Category Info", {"fields": ("category_name", "code_name")}),
        (
            "Timestamps",
            {"fields": ("created_at",), "classes": ("collapse",)},
        ),
    )


@admin.register(DashboardActivityType)
class DashboardActivityTypeAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "activity_name",
        "activity_category",
        "code_name",
        "created_at",
    ]
    list_filter = ["activity_category", "created_at"]
    search_fields = ["activity_name", "code_name", "activity_category__category_name"]
    ordering = ["activity_name"]
    readonly_fields = ["created_at"]
    list_per_page = 25
    autocomplete_fields = ["activity_category"]

    fieldsets = (
        (
            "Activity Info",
            {"fields": ("activity_name", "activity_category", "code_name")},
        ),
        (
            "Timestamps",
            {"fields": ("created_at",), "classes": ("collapse",)},
        ),
    )


@admin.register(DashboardActivityLog)
class DashboardActivityLogAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dashboard",
        "user",
        "activity_type",
        "user_ip_address",
        "created_at",
    ]
    list_filter = ["activity_type", "created_at", "dashboard", "user"]
    search_fields = [
        "dashboard__title",
        "user__email",
        "user__username",
        "user_ip_address",
        "activity_type__activity_name",
    ]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at"]
    list_per_page = 50
    autocomplete_fields = ["dashboard", "user", "activity_type"]

    fieldsets = (
        ("Activity Info", {"fields": ("dashboard", "user", "activity_type")}),
        ("Context", {"fields": ("user_ip_address",)}),
        ("Timestamps", {"fields": ("created_at",), "classes": ("collapse",)}),
    )


@admin.register(GraphsActivityTypeCategory)
class GraphActivityTypeCategoryAdmin(admin.ModelAdmin):
    list_display = ["id", "category_name", "code_name", "created_at"]
    list_filter = ["created_at"]
    search_fields = ["category_name", "code_name"]
    ordering = ["category_name"]
    readonly_fields = ["created_at"]
    list_per_page = 25

    fieldsets = (
        ("Category Info", {"fields": ("category_name", "code_name")}),
        (
            "Timestamps",
            {"fields": ("created_at",), "classes": ("collapse",)},
        ),
    )


@admin.register(GraphsActivityType)
class GraphActivityTypeAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "activity_name",
        "activity_category",
        "code_name",
        "created_at",
    ]
    list_filter = ["activity_category", "created_at"]
    search_fields = ["activity_name", "code_name", "activity_category__category_name"]
    ordering = ["activity_name"]
    readonly_fields = ["created_at"]
    list_per_page = 25
    autocomplete_fields = ["activity_category"]

    fieldsets = (
        (
            "Activity Info",
            {"fields": ("activity_name", "activity_category", "code_name")},
        ),
        (
            "Timestamps",
            {"fields": ("created_at",), "classes": ("collapse",)},
        ),
    )


@admin.register(GraphsActivityLog)
class GraphActivityLogAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "graph",
        "user",
        "activity_type",
        "user_ip_address",
        "created_at",
    ]
    list_filter = ["activity_type", "created_at", "graph__dashboard", "user"]
    search_fields = [
        "graph__title",
        "user__email",
        "user__username",
        "user_ip_address",
        "activity_type__activity_name",
    ]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at"]
    list_per_page = 50
    autocomplete_fields = ["graph", "user", "activity_type"]

    fieldsets = (
        ("Activity Info", {"fields": ("graph", "user", "activity_type")}),
        ("Context", {"fields": ("user_ip_address",)}),
        ("Timestamps", {"fields": ("created_at",), "classes": ("collapse",)}),
    )


# ============================================
# AI ANALYSIS RESULT ADMIN
# ============================================


@admin.register(AIAnalysisResult)
class AIAnalysisResultAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dashboard",
        "dataset",
        "status",
        "input_hash",
        "computed_at",
        "created_at",
    ]
    list_filter = ["status", "created_at", "computed_at"]
    search_fields = [
        "dashboard__title",
        "dataset__file_name",
        "input_hash",
    ]
    ordering = ["-computed_at", "-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at", "updated_at", "computed_at"]
    list_per_page = 50
    autocomplete_fields = ["dashboard", "dataset"]

    fieldsets = (
        (
            "Relations",
            {"fields": ("dashboard", "dataset")},
        ),
        (
            "Analysis Data",
            {"fields": ("result_json", "status", "input_hash", "error_message")},
        ),
        (
            "Timestamps",
            {
                "fields": ("computed_at", "created_at", "updated_at"),
                "classes": ("collapse",),
            },
        ),
    )


# ============================================
# TREND ANALYZER QUESTION ADMIN
# ============================================


@admin.register(TrendAnalyzerQuestion)
class TrendAnalyzerQuestionAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dashboard",
        "dataset",
        "question_preview",
        "featured",
        "created_at",
    ]
    list_filter = ["featured", "created_at"]
    search_fields = [
        "dashboard__title",
        "dataset__file_name",
        "question",
    ]
    ordering = ["-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at", "updated_at"]
    list_per_page = 50
    autocomplete_fields = ["dashboard", "dataset"]
    list_editable = ["featured"]

    fieldsets = (
        (
            "Relations",
            {"fields": ("dashboard", "dataset")},
        ),
        (
            "Question & Answer",
            {"fields": ("question", "answer_json", "featured")},
        ),
        (
            "Timestamps",
            {
                "fields": ("created_at", "updated_at"),
                "classes": ("collapse",),
            },
        ),
    )

    def question_preview(self, obj):
        return obj.question[:100] + "..." if len(obj.question) > 100 else obj.question

    question_preview.short_description = "Question"


# ============================================
# CAUSAL ANALYSIS RESULT ADMIN
# ============================================


@admin.register(CausalAnalysisResult)
class CausalAnalysisResultAdmin(admin.ModelAdmin):
    form = CausalAnalysisResultAdminForm
    list_display = [
        "id",
        "dashboard",
        "column",
        "dataset",
        "status",
        "input_hash",
        "computed_at",
        "created_at",
    ]
    list_filter = ["status", "created_at", "computed_at"]
    search_fields = [
        "dashboard__title",
        "dataset__file_name",
        "input_hash",
    ]
    ordering = ["-computed_at", "-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at", "updated_at", "computed_at"]
    list_per_page = 50
    autocomplete_fields = ["dashboard", "dataset"]

    fieldsets = (
        (
            "Relations",
            {"fields": ("dashboard", "column", "dataset")},
        ),
        (
            "Analysis Data",
            {"fields": ("result_json", "status", "input_hash", "error_message")},
        ),
        (
            "Timestamps",
            {
                "fields": ("computed_at", "created_at", "updated_at"),
                "classes": ("collapse",),
            },
        ),
    )


# ============================================
# EXECUTIVE SUMMARY ADMIN
# ============================================


@admin.register(ExecutiveSummary)
class ExecutiveSummaryAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "dashboard",
        "created_at",
        "updated_at",
    ]
    list_filter = ["created_at", "updated_at"]
    search_fields = ["dashboard__title", "dashboard__business__business_name"]
    ordering = ["-updated_at", "-created_at"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at", "updated_at"]
    list_per_page = 50
    autocomplete_fields = ["dashboard"]

    fieldsets = (
        ("Relations", {"fields": ("dashboard",)}),
        (
            "Input Data",
            {
                "fields": (
                    "ai_analysis",
                    "causal_analysis",
                    "trends_analysis",
                )
            },
        ),
        (
            "Summary Data",
            {"fields": ("summary_text",)},
        ),
        (
            "Timestamps",
            {
                "fields": ("created_at", "updated_at"),
                "classes": ("collapse",),
            },
        ),
    )


# ============================================
# CUSTOM ADMIN SITE CONFIGURATION
# ============================================

admin.site.site_header = "Power Data BI Administration"
admin.site.site_title = "Power Data BI Admin"
admin.site.index_title = "Welcome to Power Data BI Administration"
