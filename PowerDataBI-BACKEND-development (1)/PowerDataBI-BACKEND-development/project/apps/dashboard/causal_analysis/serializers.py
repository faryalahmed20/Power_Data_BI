"""Serializers for causal analysis API"""

from rest_framework import serializers


class CausalAnalysisRequestSerializer(serializers.Serializer):
    """Serializer for requesting causal analysis"""
    
    outcome_column = serializers.CharField(
        max_length=256,
        required=False,
        allow_blank=True,
        allow_null=True,
        help_text="Name of the outcome/target column to analyze (optional - will auto-select if not provided)"
    )
    
    def validate_outcome_column(self, value):
        """Validate that outcome column is provided"""
        if value and value.strip() == "":
            return None
        return value


class DriverSerializer(serializers.Serializer):
    """Serializer for driver information"""
    column_name = serializers.CharField()
    coefficient = serializers.FloatField()
    correlation = serializers.FloatField()
    elasticity = serializers.FloatField()
    rank = serializers.IntegerField()
    description = serializers.CharField()


class ScenarioValueSerializer(serializers.Serializer):
    """Serializer for individual scenario"""
    change_percent = serializers.IntegerField()
    actual_value = serializers.FloatField()
    predicted_value = serializers.FloatField()
    impact_percent = serializers.FloatField()
    impact_value = serializers.FloatField()


class ScenarioSetSerializer(serializers.Serializer):
    """Serializer for a set of scenarios for one driver"""
    driver_column = serializers.CharField()
    driver_rank = serializers.IntegerField()
    current_value = serializers.FloatField()
    scenarios = ScenarioValueSerializer(many=True)


class RecommendationSerializer(serializers.Serializer):
    """Serializer for recommendations"""
    rank = serializers.IntegerField()
    recommendation = serializers.CharField()
    impact = serializers.CharField()
    rationale = serializers.CharField()
    column = serializers.CharField()
