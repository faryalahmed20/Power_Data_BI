from django_filters import rest_framework as filters
from apps.users.models.user import User


class UserFilter(filters.FilterSet):
    first_name = filters.CharFilter(lookup_expr="icontains")
    last_name = filters.CharFilter(lookup_expr="icontains")
    email = filters.CharFilter(lookup_expr="iexact")
    country = filters.CharFilter(lookup_expr="icontains")
    groups = filters.CharFilter(method="filter_by_group_name")

    def filter_by_group_name(self, queryset, name, value):
        return queryset.filter(
            user_roles__group__name__iexact=value.strip(),
        ).distinct()

    is_active = filters.BooleanFilter()

    class Meta:
        model = User
        fields = [
            "first_name",
            "last_name",
            "email",
            "country",
            "groups",
            "is_active",
        ]
