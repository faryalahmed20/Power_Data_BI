# # ============================================
# # Power Data BI - Complete Django Models
# # Based on Data Dictionary
# # ============================================

# from django.db import models
# from django.contrib.auth.models import AbstractBaseUser, BaseManager, PermissionsMixin
# from django.core.validators import EmailValidator, RegexValidator


# class DatasetVersion(models.Model):
#     """Version history of datasets"""

#     version_id = models.AutoField(primary_key=True)
#     file_name = models.CharField(max_length=256)
#     row_count = models.IntegerField(null=True, blank=True)
#     changes_summary = models.TextField(null=True, blank=True)
#     created_at = models.DateTimeField(auto_now_add=True)

#     dataset = models.ForeignKey(
#         Dataset, on_delete=models.CASCADE, related_name="versions"
#     )

#     class Meta:
#         db_table = "dataset_version"
#         verbose_name = "Dataset Version"
#         verbose_name_plural = "Dataset Versions"
#         ordering = ["-created_at"]
#         indexes = [
#             models.Index(fields=["dataset", "-created_at"]),
#         ]

#     def __str__(self):
#         return f"{self.dataset.file_name} - Version {self.version_id}"


# # ============================================
# # 7. ANALYSES & INSIGHTS
# # ============================================


# class Analysis(models.Model):
#     """Analytical processes run on datasets"""

#     analysis_id = models.AutoField(primary_key=True)
#     summary = models.TextField(null=True, blank=True)
#     processing_time = models.FloatField(null=True, blank=True)
#     created_at = models.DateTimeField(auto_now_add=True)

#     graph = models.ForeignKey(Graph, on_delete=models.CASCADE, related_name="analyses")

#     class Meta:
#         db_table = "analyses"
#         verbose_name = "Analysis"
#         verbose_name_plural = "Analyses"
#         indexes = [
#             models.Index(fields=["graph"]),
#             models.Index(fields=["-created_at"]),
#         ]

#     def __str__(self):
#         return f"Analysis for {self.graph.title}"


# class Insight(models.Model):
#     """Key findings derived from analyses"""

#     INSIGHT_TYPES = [
#         ("DESCRIPTIVE", "Descriptive"),
#         ("DIAGNOSTIC", "Diagnostic"),
#         ("PREDICTIVE", "Predictive"),
#         ("PRESCRIPTIVE", "Prescriptive"),
#     ]

#     insight_id = models.AutoField(primary_key=True)
#     insight_type = models.CharField(
#         max_length=20, choices=INSIGHT_TYPES, default="DESCRIPTIVE"
#     )
#     title = models.CharField(max_length=256)
#     description = models.TextField(null=True, blank=True)
#     created_at = models.DateTimeField(auto_now_add=True)

#     analysis = models.ForeignKey(
#         Analysis, on_delete=models.CASCADE, related_name="insights"
#     )

#     class Meta:
#         db_table = "insights"
#         verbose_name = "Insight"
#         verbose_name_plural = "Insights"
#         indexes = [
#             models.Index(fields=["analysis"]),
#             models.Index(fields=["insight_type"]),
#             models.Index(fields=["-created_at"]),
#         ]

#     def __str__(self):
#         return f"{self.insight_type}: {self.title}"


# # ============================================
# # 8. REPORTS
# # ============================================


# class Report(models.Model):
#     """Analytical reports generated from dashboards"""

#     report_id = models.AutoField(primary_key=True)
#     report_name = models.CharField(max_length=256)
#     report_type = models.CharField(max_length=50)  # PDF, Excel, etc.
#     generated_on = models.DateTimeField(auto_now_add=True)
#     file_path = models.CharField(max_length=256, null=True, blank=True)

#     generated_by = models.ForeignKey(
#         User, on_delete=models.PROTECT, related_name="generated_reports"
#     )

#     class Meta:
#         db_table = "reports"
#         verbose_name = "Report"
#         verbose_name_plural = "Reports"
#         indexes = [
#             models.Index(fields=["generated_by"]),
#             models.Index(fields=["-generated_on"]),
#             models.Index(fields=["report_type"]),
#         ]

#     def __str__(self):
#         return f"{self.report_name} ({self.report_type})"


# # ============================================
# # 11. COLLABORATION
# # ============================================


# class DashboardComment(models.Model):
#     """Comments on dashboards or graphs"""

#     comment_id = models.AutoField(primary_key=True)
#     comment_text = models.TextField()
#     created_at = models.DateTimeField(auto_now_add=True)

#     dashboard = models.ForeignKey(
#         Dashboard, on_delete=models.CASCADE, related_name="comments"
#     )
#     graph = models.ForeignKey(
#         Graph, on_delete=models.CASCADE, null=True, blank=True, related_name="comments"
#     )
#     user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="comments")
#     parent_comment = models.ForeignKey(
#         "self", on_delete=models.CASCADE, null=True, blank=True, related_name="replies"
#     )

#     class Meta:
#         db_table = "dashboard_comments"
#         verbose_name = "Dashboard Comment"
#         verbose_name_plural = "Dashboard Comments"
#         ordering = ["-created_at"]
#         indexes = [
#             models.Index(fields=["dashboard", "-created_at"]),
#             models.Index(fields=["graph"]),
#             models.Index(fields=["user"]),
#             models.Index(fields=["parent_comment"]),
#         ]

#     def __str__(self):
#         return f"Comment by {self.user.full_name} on {self.dashboard.title}"


# # ============================================
# # SIGNALS FOR AUTO-TRACKING
# # ============================================

# from django.db.models.signals import post_save, pre_delete
# from django.dispatch import receiver


# @receiver(post_save, sender=Dashboard)
# def log_dashboard_save(sender, instance, created, **kwargs):
#     """Automatically log dashboard creation/update"""
#     if created:
#         # Get or create 'dashboard_created' activity type
#         try:
#             category, _ = DashboardActivityTypeCategory.objects.get_or_create(
#                 category_name="Management", defaults={"code_name": "MANAGEMENT"}
#             )
#             activity_type, _ = DashboardActivityType.objects.get_or_create(
#                 activity_name="Dashboard Created",
#                 defaults={"code_name": "CREATED", "activity_category": category},
#             )

#             if instance.last_modified_by:
#                 DashboardActivityLog.objects.create(
#                     dashboard=instance,
#                     user=instance.last_modified_by,
#                     activity_type=activity_type,
#                 )
#         except:
#             pass  # Fail silently in case of issues


# @receiver(post_save, sender=Graph)
# def log_graph_save(sender, instance, created, **kwargs):
#     """Automatically log graph creation/update"""
#     if created:
#         try:
#             category, _ = GraphActivityTypeCategory.objects.get_or_create(
#                 category_name="Visualization", defaults={"code_name": "VISUALIZATION"}
#             )
#             activity_type, _ = GraphActivityType.objects.get_or_create(
#                 activity_name="Graph Created",
#                 defaults={"code_name": "CREATED", "activity_category": category},
#             )

#             GraphActivityLog.objects.create(
#                 graph=instance, user=instance.created_by, activity_type=activity_type
#             )
#         except:
#             pass
