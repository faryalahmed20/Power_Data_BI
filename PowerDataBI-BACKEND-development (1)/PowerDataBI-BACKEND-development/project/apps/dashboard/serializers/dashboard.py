from rest_framework import serializers
from apps.dashboard.models.dashboard import Dashboard
from apps.dashboard.models.graphs import Graphs
from apps.dataset.models import Dataset
import logging

# AGENTIC IMPORTS
from misc.generate_dashboard_summary import generate_dashboard_context_summary

logger = logging.getLogger(__name__)


class DashboardCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating dashboards"""

    dataset_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        allow_empty=True,
        help_text="List of dataset IDs to link with this dashboard",
    )

    context_questions = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        allow_empty=True,
        help_text="List of context questions with answers",
    )

    class Meta:
        model = Dashboard
        fields = [
            "title",
            "description",
            "visibility",
            "dataset_ids",
            "context_questions",
        ]
        extra_kwargs = {
            "title": {"required": True},
            "description": {"required": False},
            "visibility": {"required": False, "default": "PRIVATE"},
        }

    def validate(self, attrs):
        """
        Validate dataset IDs and ensure they belong to the business
        """
        dataset_ids = attrs.get("dataset_ids", [])
        business = self.context.get("business")
        user = self.context.get("request").user

        if not business:
            raise serializers.ValidationError(
                {"business": "Business context is required"}
            )

        if dataset_ids:
            # Validate all datasets exist and belong to the same business
            datasets = Dataset.objects.filter(id__in=dataset_ids, business=business)

            if datasets.count() != len(dataset_ids):
                found_ids = list(datasets.values_list("id", flat=True))
                invalid_ids = [id for id in dataset_ids if id not in found_ids]
                logger.error(
                    f"[USER: {user.id}] [VALIDATE-DASHBOARD] Invalid dataset IDs: {invalid_ids}"
                )
                raise serializers.ValidationError(
                    {
                        "dataset_ids": f"Some dataset IDs are invalid or do not belong to this business: {invalid_ids}"
                    }
                )

            # Store validated datasets in context for use in create()
            self.context["validated_datasets"] = list(datasets)

            # Log warning if datasets are already linked to other dashboards
            for dataset in datasets:
                if dataset.dashboard.exists():
                    existing_dashboards = list(
                        dataset.dashboard.values_list("title", flat=True)
                    )
                    logger.warning(
                        f"[USER: {user.id}] [VALIDATE-DASHBOARD] Dataset {dataset.id} already linked to dashboards: {existing_dashboards}"
                    )

        return attrs

    def create(self, validated_data):
        """
        Create dashboard and link datasets
        """
        dataset_ids = validated_data.pop("dataset_ids", [])
        context_questions = validated_data.pop("context_questions", [])
        business = self.context.get("business")
        user = self.context.get("request").user
        datasets_to_link = self.context.get("validated_datasets", [])

        # Generate context summary using AI if context questions are provided
        context_summary = ""
        if context_questions:
            try:
                logger.info(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] Generating context summary with {len(context_questions)} questions"
                )
                context_summary = generate_dashboard_context_summary(
                    title=validated_data["title"],
                    description=validated_data.get("description", ""),
                    context_questions=context_questions,
                )
                logger.info(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] Context summary generated successfully"
                )
            except Exception as e:
                logger.error(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] Failed to generate context summary: {str(e)}"
                )
                # Continue without context summary if generation fails
                context_summary = ""

        # Create dashboard
        dashboard = Dashboard.objects.create(
            title=validated_data["title"],
            description=validated_data.get("description", ""),
            visibility=validated_data.get("visibility", "PRIVATE"),
            context_summary=context_summary,
            business=business,
            last_modified_by=user,
        )

        # Link datasets to dashboard
        if datasets_to_link:
            for dataset in datasets_to_link:
                dataset.dashboard.add(dashboard)
                dataset.save()

            logger.info(
                f"[USER: {user.id}] [CREATE-DASHBOARD] Dashboard {dashboard.id} created and linked to {len(datasets_to_link)} dataset(s)"
            )
        else:
            logger.info(
                f"[USER: {user.id}] [CREATE-DASHBOARD] Dashboard {dashboard.id} created without linked datasets"
            )

        return dashboard


class DashboardListSerializer(serializers.ModelSerializer):
    """Serializer for listing dashboards"""

    dataset_count = serializers.SerializerMethodField()
    created_by = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(format="%B %d, %Y %I:%M %p")
    updated_at = serializers.DateTimeField(format="%B %d, %Y %I:%M %p")

    class Meta:
        model = Dashboard
        fields = [
            "id",
            "title",
            "description",
            "visibility",
            "dataset_count",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_dataset_count(self, obj):
        """Get count of linked datasets"""
        return obj.datasets.count()

    def get_created_by(self, obj):
        """Get the user who last modified the dashboard"""
        if obj.last_modified_by:
            return {
                "id": obj.last_modified_by.id,
                "username": obj.last_modified_by.username,
                "email": obj.last_modified_by.email,
            }
        return None


class DashboardDetailSerializer(serializers.ModelSerializer):
    """Serializer for dashboard details"""

    datasets = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.username", read_only=True)
    last_modified_by = serializers.CharField(
        source="last_modified_by.username", read_only=True
    )
    created_at = serializers.DateTimeField(format="%B %d, %Y %I:%M %p")
    updated_at = serializers.DateTimeField(format="%B %d, %Y %I:%M %p")

    class Meta:
        model = Dashboard
        fields = [
            "id",
            "title",
            "description",
            "visibility",
            "datasets",
            "created_by",
            "last_modified_by",
            "created_at",
            "updated_at",
        ]

    def get_datasets(self, obj):
        """Get list of linked datasets"""
        return [
            dataset.dataset_title or dataset.file_name for dataset in obj.datasets.all()
        ]


