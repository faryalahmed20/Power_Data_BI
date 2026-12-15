from rest_framework import serializers

# MODELS IMPORTS
from apps.users.models.user import User


class UserDetailSerializer(serializers.ModelSerializer):
    
    class Meta:
        model=User
        fields=[
            "username",
            "first_name",
            "last_name",
            "email",
            "date_joined",
            "profile_image",
            "country",
        ]


class UserListSerializer(serializers.ModelSerializer):

    class Meta:
        model=User
        fields = [
            "username",
            "email",
            "date_joined",
            "profile_image",
        ]
