from apps.dashboard.models.graphs import Graphs
from rest_framework import serializers
from apps.dataset.models import Dataset


class GraphListSerializer(serializers.ModelSerializer):
    """Serializer for listing graphs"""

    created_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    created_by = serializers.CharField(source="created_by.username", read_only=True)

    class Meta:
        model = Graphs
        fields = [
            "id",
            "title",
            "description",
            "query",
            "graph_type",
            "layout_config",
            "status",
            "created_by",
            "created_at",
            "vega_spec",
        ]

    def to_representation(self, instance):
        """Customize representation to conditionally include error_message"""
        data = super().to_representation(instance)

        # Only include error_message if status is failed and error exists
        if instance.status != "failed" or not instance.error_message:
            data.pop("error_message", None)

        data["last_modified_at"] = instance.updated_at.strftime("%b %d, %Y %I:%M %p")
        data["last_modified_by"] = (
            instance.updated_by.username if instance.updated_by else None
        )

        return data

    def validate_layout_config(self, value):
        """Validate layout_config structure"""
        if value is None:
            return value

        valid_breakpoints = ["lg", "md", "sm", "xs", "xxs"]
        required_keys = ["x", "y", "w", "h"]

        for bp, config in value.items():
            if bp not in valid_breakpoints:
                raise serializers.ValidationError(
                    f"Invalid breakpoint '{bp}'. Must be one of {valid_breakpoints}"
                )

            for key in required_keys:
                if key not in config:
                    raise serializers.ValidationError(
                        f"Missing required key '{key}' in breakpoint '{bp}'"
                    )

        return value
