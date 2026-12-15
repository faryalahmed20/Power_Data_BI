from rest_framework import serializers
from apps.users.models.group_profile import GroupProfile


class GroupProfileSerializer(serializers.ModelSerializer):
    """
    Serializer for the Industry model.
    """

    class Meta:
        model = GroupProfile
        fields = (
            "id",
            "group",
            "status",
            "description",
        )

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        representation["group"] = instance.group.name

        return representation
