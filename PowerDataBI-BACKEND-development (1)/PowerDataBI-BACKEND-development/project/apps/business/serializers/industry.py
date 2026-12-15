from rest_framework import serializers
from apps.business.models.industry import Industry


class IndustrySerializer(serializers.ModelSerializer):
    """
    Serializer for the Industry model.
    """

    class Meta:
        model = Industry
        fields = (
            "id",
            "industry_name",
            "description",
        )
