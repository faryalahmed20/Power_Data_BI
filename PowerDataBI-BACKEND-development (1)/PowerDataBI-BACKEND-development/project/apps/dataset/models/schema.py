from django.db import models
from apps.common.models.time_stamped_model import TimeStampedModel
from .dataset import Dataset


class DataSchema(TimeStampedModel):
    """
    Defines the normalized structure of the dataset.
    Represents the column-level schema extracted from the uploaded file.
    """
    
    dataset = models.OneToOneField(
        Dataset, 
        on_delete=models.CASCADE, 
        related_name="schema"
    )
    
    # JSON structure: list of column definitions
    # Example: [{"name": "col1", "normalized_name": "col_1", "index": 0, "data_type": "numeric"}, ...]
    columns = models.JSONField()
    
    # For complex Excel files with hierarchical headers
    # Example: {"headers": [["Q1", "Q1", "Q2"], ["Sales", "Profit", "Sales"]], "depth": 2}
    header_structure = models.JSONField(null=True, blank=True)
    
    # Detected data boundaries and orientation
    # Example: {"start_row": 3, "end_row": 100, "start_col": 0, "end_col": 5, "orientation": "row-major"}
    data_boundaries = models.JSONField(null=True, blank=True)
    
    # Overall confidence score from structure analyzer
    confidence_score = models.FloatField(default=1.0)
    
    # Total number of records extracted
    record_count = models.IntegerField(default=0)
    
    timezone = None
    
    class Meta:
        db_table = "data_schema"
        verbose_name = "Data Schema"
        verbose_name_plural = "Data Schemas"
        indexes = [
            models.Index(fields=["dataset"]),
        ]
    
    def __str__(self):
        return f"Schema for {self.dataset.file_name}"


class ColumnMetadata(TimeStampedModel):
    """
    Stores rich semantic metadata for each column in the schema.
    This enables AI-driven insights and better visualization recommendations.
    """
    
    schema = models.ForeignKey(
        DataSchema,
        on_delete=models.CASCADE,
        related_name="column_metadata"
    )
    
    # Column identifier (normalized name)
    column_name = models.CharField(max_length=256)
    
    # Original column label from the file (may include hierarchy)
    original_label = models.TextField()
    
    # Column index in the schema
    column_index = models.IntegerField()
    
    # Inferred data type: numeric, categorical, datetime, boolean, text
    data_type = models.CharField(max_length=50)
    
    # Semantic role: dimension, metric, identifier, time, category
    semantic_role = models.CharField(max_length=50, null=True, blank=True)
    
    # AI-generated description of what this column represents
    description = models.TextField(null=True, blank=True)
    
    # Detected unit (e.g., "USD", "kg", "%")
    unit = models.CharField(max_length=50, null=True, blank=True)
    
    # Statistical summary
    # Example: {"min": 0, "max": 100, "mean": 50, "null_count": 5, "unique_count": 20}
    statistics = models.JSONField(null=True, blank=True)
    
    # Whether this column can contain null values
    is_nullable = models.BooleanField(default=True)
    
    # Cardinality: low, medium, high
    cardinality = models.CharField(max_length=20, null=True, blank=True)
    
    # Additional AI-inferred properties
    # Example: {"is_primary_key": false, "suggested_visualizations": ["bar", "line"]}
    ai_metadata = models.JSONField(null=True, blank=True)
    
    timezone = None
    
    class Meta:
        db_table = "column_metadata"
        verbose_name = "Column Metadata"
        verbose_name_plural = "Column Metadata"
        indexes = [
            models.Index(fields=["schema", "column_name"]),
            models.Index(fields=["data_type"]),
            models.Index(fields=["semantic_role"]),
        ]
        unique_together = [["schema", "column_name"]]
    
    def __str__(self):
        return f"{self.column_name} ({self.data_type})"


class DataRecord(TimeStampedModel):
    """
    Stores the actual normalized data rows.
    Each record is a JSON object representing one row of data.
    """
    
    dataset = models.ForeignKey(
        Dataset,
        on_delete=models.CASCADE,
        related_name="records"
    )
    
    # Row index in the original file (for provenance)
    row_index = models.IntegerField()
    
    # The actual data as a JSON object
    # Example: {"col_1": 100, "col_2": "Category A", "col_3": "2024-01-01"}
    # Keys correspond to normalized column names from DataSchema
    data = models.JSONField()
    
    # Optional: Track extraction warnings or anomalies
    # Example: {"merged_cell": true, "interpolated_value": "col_1"}
    extraction_metadata = models.JSONField(null=True, blank=True)
    
    timezone = None
    
    class Meta:
        db_table = "data_record"
        verbose_name = "Data Record"
        verbose_name_plural = "Data Records"
        indexes = [
            models.Index(fields=["dataset", "row_index"]),
        ]
        unique_together = [["dataset", "row_index"]]
    
    def __str__(self):
        return f"Record {self.row_index} for {self.dataset.file_name}"
