# Generated migration to create industries

from django.db import migrations


def create_industries(apps, schema_editor):
    """Create industry records"""
    Industry = apps.get_model("business", "Industry")

    industries = [
        "Accounting",
        "Aerospace",
        "Agriculture",
        "Apparel",
        "Architecture",
        "Automotive",
        "Banking",
        "Biotechnology",
        "Broadcasting",
        "Chemicals",
        "Construction",
        "Consulting",
        "Consumer Goods",
        "Cybersecurity",
        "Defense",
        "E-Commerce",
        "Education",
        "Electronics",
        "Energy",
        "Entertainment",
        "Environmental Services",
        "Fashion",
        "Finance",
        "Food & Beverage",
        "Gaming",
        "Healthcare",
        "Hospitality",
        "Information Technology",
        "Insurance",
        "Interior Design",
        "Legal Services",
        "Logistics",
        "Manufacturing",
        "Marketing",
        "Media",
        "Mining",
        "Non-Profit",
        "Oil & Gas",
        "Pharmaceuticals",
        "Photography",
        "Publishing",
        "Real Estate",
        "Retail",
        "Software",
        "Sports",
        "Telecommunications",
        "Tourism",
        "Transportation",
        "Utilities",
        "Venture Capital",
        "Trading",
        "Services",
    ]

    # Create industries (skip if already exists)
    for industry_name in industries:
        Industry.objects.get_or_create(
            industry_name=industry_name,
            defaults={"description": f"{industry_name} industry sector"},
        )


def reverse_industries(apps, schema_editor):
    """Reverse function to delete the created industries"""
    Industry = apps.get_model("business", "Industry")

    industries = [
        "Accounting",
        "Aerospace",
        "Agriculture",
        "Apparel",
        "Architecture",
        "Automotive",
        "Banking",
        "Biotechnology",
        "Broadcasting",
        "Chemicals",
        "Construction",
        "Consulting",
        "Consumer Goods",
        "Cybersecurity",
        "Defense",
        "E-Commerce",
        "Education",
        "Electronics",
        "Energy",
        "Entertainment",
        "Environmental Services",
        "Fashion",
        "Finance",
        "Food & Beverage",
        "Gaming",
        "Healthcare",
        "Hospitality",
        "Information Technology",
        "Insurance",
        "Interior Design",
        "Legal Services",
        "Logistics",
        "Manufacturing",
        "Marketing",
        "Media",
        "Mining",
        "Non-Profit",
        "Oil & Gas",
        "Pharmaceuticals",
        "Photography",
        "Publishing",
        "Real Estate",
        "Retail",
        "Software",
        "Sports",
        "Telecommunications",
        "Tourism",
        "Transportation",
        "Utilities",
        "Venture Capital",
        "Trading",
        "Services",
    ]

    # Delete industries
    Industry.objects.filter(industry_name__in=industries).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("business", "0005_alter_businessmember_invited_at_and_more"),
    ]

    operations = [
        migrations.RunPython(create_industries, reverse_industries),
    ]
