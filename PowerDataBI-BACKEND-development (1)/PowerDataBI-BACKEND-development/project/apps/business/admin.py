from django.contrib import admin
from apps.business.models.business import Business
from apps.business.models.business_member import BusinessMember
from apps.business.models.industry import Industry
from apps.business.models.business_invitation import BusinessInvitation


# Inline to show business members within Business admin
class BusinessMemberInline(admin.TabularInline):
    model = BusinessMember
    extra = 0
    fields = [
        "member",
        "role",
        "is_owner",
        "is_active",
        "invited_by",
        "invited_at",
        "joined_at",
    ]
    readonly_fields = ["invited_at", "joined_at"]
    raw_id_fields = ["member", "invited_by"]

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_related("member", "role__group", "invited_by")


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "business_name",
        "owner__username",
        "industry_type",
        "member_count",
        "created_at",
    ]
    list_filter = ["industry_type", "created_at"]
    search_fields = [
        "business_name",
        "owner__email",
        "owner__first_name",
        "owner__last_name",
    ]
    ordering = ["-created_at"]

    fieldsets = (
        (
            "Business Information",
            {
                "fields": (
                    "business_name",
                    "context_summary",
                    "industry_type",
                    "logo",
                )
            },
        ),
        ("Owner", {"fields": ("owner",)}),
        (
            "Timestamps",
            {"fields": ("created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )

    readonly_fields = ["created_at", "updated_at"]
    inlines = [BusinessMemberInline]

    def member_count(self, obj):
        """Display number of members in the business"""
        return obj.business_members.filter(is_active=True).count()

    member_count.short_description = "Active Members"

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_related("owner").prefetch_related("business_members")


@admin.register(BusinessMember)
class BusinessMemberAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "member_name",
        "business_name",
        "role_name",
        "is_owner",
        "is_active",
        "invited_at",
        "joined_at",
    ]
    list_filter = ["role__group__name", "is_owner", "is_active", "invited_at"]
    search_fields = [
        "member__email",
        "member__first_name",
        "member__last_name",
        "business__business_name",
    ]
    ordering = ["-invited_at"]

    fieldsets = (
        (
            "Member Information",
            {"fields": ("business", "member", "role", "is_owner", "is_active")},
        ),
        ("Invitation Details", {"fields": ("invited_by", "invited_at", "joined_at")}),
    )

    readonly_fields = ["joined_at", "invited_at"]
    raw_id_fields = ["member", "business", "invited_by"]

    def member_name(self, obj):
        return obj.member.username

    member_name.short_description = "member"
    member_name.admin_order_field = "member__first_name"

    def business_name(self, obj):
        return obj.business.business_name

    business_name.short_description = "Business"
    business_name.admin_order_field = "business__business_name"

    def role_name(self, obj):
        return obj.role.group.name

    role_name.short_description = "Role"
    role_name.admin_order_field = "role__group__name"

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_related("member", "business", "role__group", "invited_by")


@admin.register(Industry)
class IndustryAdmin(admin.ModelAdmin):
    list_display = ("id", "industry_name")
    search_fields = ("industry_name",)
    ordering = ("industry_name",)


@admin.register(BusinessInvitation)
class BusinessInvitationAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "email",
        "business_name",
        "role_name",
        "invited_by_name",
        "is_used",
        "created_at",
        "expires_at",
    ]
    list_filter = ["is_used", "created_at", "role__group__name"]
    search_fields = [
        "email",
        "business__business_name",
        "invited_by__email",
        "invited_by__first_name",
        "invited_by__last_name",
    ]
    ordering = ["-created_at"]

    fieldsets = (
        (
            "Invitation",
            {
                "fields": (
                    "business",
                    "email",
                    "role",
                    "invited_by",
                    "token",
                    "is_used",
                )
            },
        ),
        (
            "Timestamps",
            {"fields": ("created_at", "expires_at"), "classes": ("collapse",)},
        ),
    )

    readonly_fields = ["created_at", "expires_at", "token"]
    raw_id_fields = ["business", "invited_by", "role"]

    def business_name(self, obj):
        return obj.business.business_name

    business_name.short_description = "Business"
    business_name.admin_order_field = "business__business_name"

    def role_name(self, obj):
        return obj.role.group.name if obj.role and obj.role.group else ""

    role_name.short_description = "Role"
    role_name.admin_order_field = "role__group__name"

    def invited_by_name(self, obj):
        return obj.invited_by.get_full_name() if obj.invited_by else ""

    invited_by_name.short_description = "Invited By"
    invited_by_name.admin_order_field = "invited_by__first_name"

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_related("business", "role__group", "invited_by")
