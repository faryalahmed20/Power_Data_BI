from rest_framework import serializers
from rest_framework.validators import UniqueTogetherValidator

# MODEL IMPORTS
from apps.business.models.business import Business
from apps.business.models.industry import Industry
from apps.users.models.user import User


class CreateBusinessSerializer(serializers.ModelSerializer):

    industry_type = serializers.PrimaryKeyRelatedField(
        queryset=Industry.objects.all(),
        error_messages={
            "does_not_exist": "The selected industry does not exist.",
            "incorrect_type": "Industry ID must be an integer.",
        },
    )

    class Meta:
        model = Business
        fields = [
            "business_name",
            "industry_type",
            "logo",
            "owner",
        ]

        extra_kwargs = {
            "logo": {"required": False},
            "business_name": {"required": True},
            "industry_type": {"required": True},
        }

        validators = [
            UniqueTogetherValidator(
                queryset=Business.objects.all(),
                fields=["owner", "business_name"],
                message="A business with this name already exists for this owner.",
            )
        ]

    def validate_industry_type(self, value):
        """
        Validate that the industry exists.
        """
        if value and not Industry.objects.filter(id=value.id).exists():
            raise serializers.ValidationError("Invalid industry selected")
        return value

    def validate_owner(self, value):

        if value and not User.objects.filter(id=value.id).exists():
            raise serializers.ValidationError("Owner doesnot exists in the system")

        return value

    def validate(self, data):
        """Validate that the business name is unique for the given owner."""

        owner = data.get("owner")
        business_name = data.get("business_name")

        if not owner or not business_name:
            return data

        if Business.objects.filter(
            owner=owner, business_name=business_name.strip()
        ).exists():
            raise serializers.ValidationError(
                {
                    "duplicate_business": f"A business with this name '{business_name}' already exists for this owner."
                }
            )

        return data


class BusinessListSerializer(serializers.ModelSerializer):
    """Serializer for listing businesses with user's role"""

    role = serializers.SerializerMethodField()
    business_name = serializers.CharField(source="business.business_name")

    class Meta:
        model = Business
        fields = [
            "id",
            "business_name",
            "logo",
            "role",
        ]
        read_only_fields = fields

    def get_role(self, obj):
        """Get the role of the current user in this business"""
        request = self.context.get("request")
        if not request or not request.user:
            return None

        # obj is a BusinessMember instance when coming from the view
        if hasattr(obj, "role"):
            return obj.role.group.name
        return None


class BusinessDetailSerializer(serializers.ModelSerializer):
    """Serializer for detailed business view with user's role"""

    industry_type = serializers.StringRelatedField()
    owner = serializers.CharField(source="owner.username")
    created_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    updated_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    role = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = [
            "id",
            "business_name",
            "industry_type",
            "logo",
            "owner",
            "created_at",
            "updated_at",
            "role",
        ]
        read_only_fields = fields

    def get_role(self, obj):
        """Get the role of the current user in this business"""
        request = self.context.get("request")
        if not request or not request.user:
            return None

        # Get the BusinessMember record for this user and business
        from apps.business.models.business_member import BusinessMember

        try:
            membership = BusinessMember.objects.get(
                business=obj, member=request.user, is_active=True
            )
            return membership.role.group.name
        except BusinessMember.DoesNotExist:
            return None
