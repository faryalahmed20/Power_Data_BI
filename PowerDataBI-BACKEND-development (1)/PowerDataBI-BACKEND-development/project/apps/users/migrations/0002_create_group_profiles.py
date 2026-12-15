# Generated migration to create group profiles (owner, partner, analyst)

from django.db import migrations
from apps.common.models.utils import Status


def create_group_profiles(apps, schema_editor):
    """Create three group profiles: owner, partner, and analyst"""
    Group = apps.get_model("auth", "Group")
    GroupProfile = apps.get_model("users", "GroupProfile")

    # Define the roles to create
    roles = [
        {"name": "owner", "description": "Business owner with full control and access"},
        {
            "name": "partner",
            "description": "Partner with extended permissions and access",
        },
        {
            "name": "analyst",
            "description": "Analyst with read-only and analysis permissions",
        },
    ]

    # Create groups and their profiles
    for role_data in roles:
        group, created = Group.objects.get_or_create(name=role_data["name"])

        if created:
            # Create GroupProfile for the new group
            GroupProfile.objects.create(
                group=group, status=Status.ACTIVE, description=role_data["description"]
            )


def reverse_group_profiles(apps, schema_editor):
    """Reverse function to delete the created group profiles"""
    Group = apps.get_model("auth", "Group")
    GroupProfile = apps.get_model("users", "GroupProfile")

    roles_to_delete = ["owner", "partner", "analyst"]

    for role_name in roles_to_delete:
        try:
            group = Group.objects.get(name=role_name)
            GroupProfile.objects.filter(group=group).delete()
            group.delete()
        except Group.DoesNotExist:
            pass


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(create_group_profiles, reverse_group_profiles),
    ]
