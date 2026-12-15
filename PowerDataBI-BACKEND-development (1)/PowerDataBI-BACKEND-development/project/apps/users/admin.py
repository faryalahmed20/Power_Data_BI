from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission

# MODEL IMPORTS
from apps.users.models.group_profile import GroupProfile


admin.site.register(Permission)

User = get_user_model()

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    model = User
    list_display = (
        "id",
        "username",
        "email",
        "country",
        "is_active",
    )

    search_fields = (
        "username",
        "email",
    )
    list_filter = (
        "country",
        "is_active",
    )
    readonly_fields = ("last_login",)

    fieldsets = (
        (
            "Account Info",
            {"fields": ("username", "email", "password")},
        ),
        (
            "Personal Info",
            {
                "fields": (
                    "first_name",
                    "last_name",
                    "profile_image",
                    "country",
                    "timezone",
                )
            },
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                )
            },
        ),
        ("Timestamps", {"fields": ("last_login",)}),
    )
    add_fieldsets = (
        (
            "Account Info",
            {
                "fields": (
                    "username",
                    "email",
                    "password1",
                    "password2",
                )
            },
        ),
        (
            "Personal Info",
            {
                "fields": (
                    "first_name",
                    "last_name",
                    "profile_image",
                    "country",
                    "timezone",
                )
            },
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                )
            },
        ),
        ("Timestamps", {"fields": ("last_login",)}),
    )

    filter_horizontal = ()


@admin.register(GroupProfile)
class GroupProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "get_group_name", "status")
    search_fields = ("get_group_name", "status")

    fieldsets = (("Group Info", {"fields": ("group", "status")}),)

    add_fieldsets = (("Group Info", {"fields": ("group", "status")}),)

    @admin.display(description="Group Name")
    def get_group_name(self, obj):
        return obj.group.name
