# Generated manually to add per-column causal analysis support

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("dashboard", "0011_alter_executivesummary_ai_analysis_and_more"),
        ("dataset", "0006_dataset_uploaded_by"),
    ]

    operations = [
        migrations.AddField(
            model_name="causalanalysisresult",
            name="column",
            field=models.ForeignKey(
                blank=True,
                null=True,
                help_text="The column for which causal analysis was performed",
                on_delete=django.db.models.deletion.CASCADE,
                related_name="causal_analysis_results",
                to="dataset.columnmetadata",
            ),
        ),
    ]
