"""
Dataset serializers for API endpoints
"""

from rest_framework import serializers
from apps.dataset.models import Dataset, DataSchema, ColumnMetadata, DataRecord


class DatasetUploadSerializer(serializers.ModelSerializer):
    """Serializer for dataset upload"""

    file = serializers.FileField(write_only=True)
    dashboard_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Dataset
        fields = [
            "id",
            "file",
            "dashboard_id",
            "file_name",
            "file_type",
            "ingestion_status",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "file_name",
            "file_type",
            "ingestion_status",
            "created_at",
        ]


class DatasetListSerializer(serializers.ModelSerializer):
    """Serializer for listing datasets"""

    record_count = serializers.SerializerMethodField()
    column_count = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    uploaded_by = serializers.CharField(source="uploaded_by.username")

    class Meta:
        model = Dataset
        fields = [
            "id",
            "dataset_title",
            "file_name",
            "file_type",
            "description",
            "ingestion_status",
            "uploaded_by",
            "is_preprocessed",
            "record_count",
            "column_count",
            "created_at",
        ]

    def get_record_count(self, obj):
        if hasattr(obj, "schema"):
            return obj.schema.record_count
        return 0

    def get_column_count(self, obj):
        if hasattr(obj, "schema"):
            return len(obj.schema.columns)
        return 0


class ColumnMetadataSerializer(serializers.ModelSerializer):
    """Serializer for column metadata"""

    class Meta:
        model = ColumnMetadata
        fields = [
            "id",
            "column_name",
            "original_label",
            "column_index",
            "data_type",
            "semantic_role",
            "description",
            "unit",
            "statistics",
            "is_nullable",
            "cardinality",
            "ai_metadata",
        ]


class DataSchemaSerializer(serializers.ModelSerializer):
    """Serializer for data schema with column metadata"""

    column_metadata = ColumnMetadataSerializer(many=True, read_only=True)

    class Meta:
        model = DataSchema
        fields = [
            "id",
            "columns",
            "header_structure",
            "data_boundaries",
            "confidence_score",
            "record_count",
            "column_metadata",
            "created_at",
        ]


class DataRecordSerializer(serializers.ModelSerializer):
    """Serializer for individual data records"""

    class Meta:
        model = DataRecord
        fields = ["id", "row_index", "data"]


class DatasetDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer with schema and sample records"""

    schema = DataSchemaSerializer(read_only=True)
    sample_records = serializers.SerializerMethodField()
    dashboards = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    updated_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")

    class Meta:
        model = Dataset
        fields = [
            "id",
            "dataset_title",
            "description",
            "file_name",
            "file_type",
            "storage_path",
            "source_type",
            "metadata",
            "is_preprocessed",
            "ingestion_status",
            "schema",
            "suggested_queries",
            "suggested_dashboard_queries",
            "dashboards",
            "sample_records",
            "uploaded_by",
            "created_at",
            "updated_at",
        ]

    def get_sample_records(self, obj):
        records = obj.records.all()[:10]  # First 10 records as sample
        return DataRecordSerializer(records, many=True).data

    def get_dashboards(self, obj):
        """Return list of dashboard names"""
        return [dashboard.title for dashboard in obj.dashboard.all()]
