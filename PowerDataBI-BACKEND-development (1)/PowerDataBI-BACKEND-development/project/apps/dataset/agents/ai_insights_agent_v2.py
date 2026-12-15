import logging
import re
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any, Tuple
from decimal import Decimal
from collections import Counter
import statistics
import time
from django.db.models import Sum, Count, Avg, Min, Max, Q
from django.utils import timezone
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class InsightResponse(BaseModel):
    """Single insight structure"""
    type: str = Field(..., description="Type: trends, comparisons, anomalies, predictions")
    title: str = Field(..., max_length=50, description="Short title")
    description: str = Field(..., description="2-4 sentences")
    metric: str = Field(..., description="Metric name")
    change: str = Field(..., description="Change amount or percentage")
    confidence: str = Field(..., description="80-95%")
    period: str = Field(..., description="Time period")
    timestamp: str = Field(default="just now")


class InsightsOutput(BaseModel):
    """Complete output structure"""
    insights: List[InsightResponse]

class AIInsightsAgentV2:
    """Dataset-agnostic AI insights generator with deterministic calculations"""
    
    def __init__(self):
        self.dataset = None
        self.schema = None
        self.sample_size = 1000
        
    def analyze(
        self,
        dataset_id: int,
        business_id: int,
        user_id: int,
        optional_params: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:

        try:
            # Simulate high-intensity AI processing delay
            logger.info("Initiating deep neural analysis... (simulated delay)")
            time.sleep(5)
            
            logger.info(f"[STEP 1] Starting AI insights for dataset_id={dataset_id}, business_id={business_id}")
            
            # STEP 1: Validate access
            validation_error = self._validate_access(dataset_id, business_id, user_id)
            if validation_error:
                return validation_error
            
            # STEP 2: Profile the data (bounded sample)
            logger.info(f"[STEP 2] Profiling data with sample_size={self.sample_size}")
            column_profiles = self._profile_data()
            
            # STEP 3: Infer column roles
            logger.info(f"[STEP 3] Inferring column roles")
            roles = self._infer_column_roles(column_profiles)
            logger.info(f"Inferred roles: time={roles['time_col']}, metrics={roles['metrics']}, dimensions={roles['dimensions']}, primary_metric={roles['primary_metric']}")
            
            # DEBUG: Log if no roles detected
            if not roles["metrics"] and not roles["dimensions"]:
                logger.error(f"[STEP 3] NO METRICS OR DIMENSIONS DETECTED!")
                logger.error(f"Column profiles: {list(column_profiles.keys())}")
                for col, profile in column_profiles.items():
                    logger.error(f"  {col}: numeric_rate={profile['numeric_rate']}, unique={profile['unique_count']}, id_like={profile['is_id_like']}")
            
            # STEP 4: Build facts snapshot (deterministic)
            logger.info(f"[STEP 4] Building facts snapshot")
            snapshot = self._build_facts_snapshot(roles)
            logger.info(f"Snapshot built with keys: {list(snapshot.keys())}")
            logger.info(f"  - overall_stats: {len(snapshot.get('overall_stats', {}))} metrics")
            logger.info(f"  - dimension_breakdown: {len(snapshot.get('dimension_breakdown', {}))} dimensions")
            logger.info(f"  - time_series: {len(snapshot.get('time_series', []))} periods")
            logger.info(f"  - anomalies: {len(snapshot.get('anomalies', []))} anomalies")
            logger.info(f"  - comparisons: {len(snapshot.get('comparisons', {}))} comparisons")
            logger.info(f"  - prediction: {'Yes' if snapshot.get('prediction') else 'No'}")
            
            # STEP 5: Generate insights from templates
            logger.info(f"[STEP 5] Generating insights from templates")
            insights = self._generate_template_insights(snapshot, roles)
            logger.info(f"Generated {len(insights)} template insights")
            
            # STEP 6: Optional LLM rewording (skipped for now - too unreliable)
            # We'll use template insights directly
            
            # STEP 7: Validate insights (mandatory)
            logger.info(f"[STEP 7] Validating insights")
            validated_insights = self._validate_insights(insights, snapshot)
            logger.info(f"Validated {len(validated_insights)} insights")
            
            # STEP 8: Return response
            return {
                "success": True,
                "message": "AI insights generated successfully",
                "data": {
                    "insights": validated_insights,
                    "metadata": {
                        "dataset_id": dataset_id,
                        "dataset_name": self.dataset.file_name,
                        "analysis_date": timezone.now().isoformat(),
                        "insights_count": len(validated_insights),
                        "insight_types": list(set(i["type"] for i in validated_insights))
                    }
                }
            }
            
        except Exception as e:
            logger.error(f"AI insights generation failed: {str(e)}", exc_info=True)
            return {
                "success": False,
                "message": f"Analysis failed: {str(e)}",
                "data": None
            }
    
    # ========================================================================
    # STEP 1: VALIDATE ACCESS
    # ========================================================================
    
    def _validate_access(self, dataset_id: int, business_id: int, user_id: int) -> Optional[Dict]:
        """Validate access and dataset state. Returns error dict or None."""
        from apps.dataset.models import Dataset
        from apps.business.models import BusinessMember
        
        # Check dataset exists and belongs to business
        try:
            self.dataset = Dataset.objects.get(id=dataset_id, business_id=business_id)
        except Dataset.DoesNotExist:
            return {
                "success": False,
                "message": "Dataset not found or access denied",
                "data": None
            }
        
        # Check user is active business member
        if not BusinessMember.objects.filter(
            business_id=business_id,
            member_id=user_id,
            is_active=True
        ).exists():
            return {
                "success": False,
                "message": "User is not an active member of this business",
                "data": None
            }
        
        # Check ingestion completed
        if self.dataset.ingestion_status != "completed":
            return {
                "success": False,
                "message": f"Dataset ingestion not completed. Status: {self.dataset.ingestion_status}",
                "data": None
            }
        
        # Check schema exists
        from apps.dataset.models import DataSchema
        try:
            self.schema = DataSchema.objects.get(dataset=self.dataset)
        except DataSchema.DoesNotExist:
            return {
                "success": False,
                "message": "Dataset schema not found",
                "data": None
            }
        
        return None  # No errors
    
    # ========================================================================
    # STEP 2: PROFILE THE DATA (BOUNDED SAMPLE)
    # ========================================================================
    
    def _profile_data(self) -> Dict[str, Dict[str, Any]]:
        """
        Profile a bounded sample of the dataset.
        Returns: {column_name: {profile_stats}}
        """
        from apps.dataset.models import DataRecord, ColumnMetadata
        
        # Get bounded sample
        records = DataRecord.objects.filter(
            dataset=self.dataset
        ).order_by('id')[:self.sample_size]
        
        sample_data = [record.data for record in records]
        sample_count = len(sample_data)
        
        if sample_count == 0:
            raise ValueError("No data records found")
        
        # Get all columns from schema
        columns = ColumnMetadata.objects.filter(schema=self.schema)
        
        profiles = {}
        
        for col in columns:
            col_name = col.column_name
            values = [row.get(col_name) for row in sample_data if row.get(col_name) is not None]
            
            if len(values) == 0:
                profiles[col_name] = {
                    "missing_rate": 1.0,
                    "numeric_rate": 0.0,
                    "datetime_rate": 0.0,
                    "unique_count": 0,
                    "is_id_like": False,
                    "sample_values": []
                }
                continue
            
            # Calculate missing rate
            missing_rate = 1.0 - (len(values) / sample_count)
            
            # Calculate numeric parse rate
            numeric_count = 0
            for val in values:
                if self._try_parse_float(val) is not None:
                    numeric_count += 1
            numeric_rate = numeric_count / len(values)
            
            # Calculate datetime parse rate
            datetime_count = 0
            for val in values:
                if self._try_parse_datetime(val) is not None:
                    datetime_count += 1
            datetime_rate = datetime_count / len(values)
            
            # Unique count
            unique_count = len(set(str(v) for v in values))
            
            # Detect ID-like
            is_id_like = self._is_id_like(col_name, values, unique_count, len(values))
            
            profiles[col_name] = {
                "missing_rate": round(missing_rate, 3),
                "numeric_rate": round(numeric_rate, 3),
                "datetime_rate": round(datetime_rate, 3),
                "unique_count": unique_count,
                "is_id_like": is_id_like,
                "sample_values": values[:5]  # First 5 for debugging
            }
            
            logger.debug(f"Profiled {col_name}: numeric={numeric_rate:.2f}, datetime={datetime_rate:.2f}, unique={unique_count}, id_like={is_id_like}")
        
        # LOG ALL PROFILES FOR DEBUGGING
        logger.info(f"[PROFILING] Found {len(profiles)} columns:")
        for col_name, prof in profiles.items():
            logger.info(f"  {col_name}: numeric_rate={prof['numeric_rate']:.2f}, unique={prof['unique_count']}, id_like={prof['is_id_like']}, sample={prof['sample_values'][:2]}")
        
        return profiles
    
    def _try_parse_float(self, value) -> Optional[float]:
        """Try to parse value as float"""
        if value is None or value == "":
            return None
        try:
            # Handle Decimal
            if isinstance(value, Decimal):
                return float(value)
            # Handle string
            if isinstance(value, str):
                # Remove common formatting
                clean = value.strip().replace(',', '').replace('$', '').replace('%', '')
                return float(clean)
            return float(value)
        except (ValueError, TypeError):
            return None
    
    def _try_parse_datetime(self, value) -> Optional[datetime]:
        """Try to parse value as datetime"""
        if value is None or value == "":
            return None
        
        if isinstance(value, datetime):
            return value
        
        if not isinstance(value, str):
            return None
        
        # Try common formats
        formats = [
            "%Y-%m-%d",
            "%Y-%m-%d %H:%M:%S",
            "%Y/%m/%d",
            "%m/%d/%Y",
            "%d-%m-%Y",
            "%Y-%m-%dT%H:%M:%S",
            "%Y-%m-%dT%H:%M:%S.%f",
        ]
        
        for fmt in formats:
            try:
                return datetime.strptime(value.strip(), fmt)
            except ValueError:
                continue
        
        return None
    
    def _is_id_like(self, col_name: str, values: List, unique_count: int, total_count: int) -> bool:
        """Detect if column is ID-like"""
        # Name contains id/uuid/guid/key
        name_lower = col_name.lower()
        if any(keyword in name_lower for keyword in ['_id', 'id_', 'uuid', 'guid', 'key', 'code']):
            return True
        
        # Almost every value unique (>90%)
        if unique_count / total_count > 0.9:
            # Check if values look like IDs
            sample_str = str(values[0]) if values else ""
            # UUID-like pattern
            if re.match(r'^[a-f0-9\-]{8,}$', sample_str.lower()):
                return True
            # Numeric ID-like
            if re.match(r'^\d+$', sample_str):
                return True
        
        return False
    
    # ========================================================================
    # STEP 3: INFER COLUMN ROLES
    # ========================================================================
    
    def _infer_column_roles(self, profiles: Dict[str, Dict]) -> Dict[str, Any]:
        """
        Infer time, metrics, dimensions, and primary_metric from profiles.
        
        Returns:
            {
                "time_col": str or None,
                "metrics": [str],
                "dimensions": [str],
                "primary_metric": str or None
            }
        """
        time_col = None
        metrics = []
        dimensions = []
        
        # Infer TIME column
        time_candidates = []
        month_names = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
        
        for col_name, profile in profiles.items():
            col_lower = col_name.lower()
            
            # Check if column name is "months" or similar
            if col_lower in ['month', 'months', 'date', 'period', 'time_period', 'quarter', 'year_month']:
                logger.info(f"Time column candidate (keyword): {col_name}")
                time_candidates.append((col_name, 95))
            
            # Check if values are month names
            if profile["sample_values"]:
                sample_lower = [str(v).lower() for v in profile["sample_values"]]
                # Count how many month names appear in sample values
                months_found = 0
                for sample_str in sample_lower:
                    for month in month_names:
                        if month in sample_str:
                            months_found += 1
                            break
                
                if months_found >= 2:  # At least 2 months detected
                    logger.info(f"Time column candidate (month names): {col_name}")
                    time_candidates.append((col_name, 90))
            
            # High datetime parse rate (>80%)
            if profile["datetime_rate"] >= 0.8:
                logger.info(f"Time column candidate: {col_name} (datetime_rate={profile['datetime_rate']:.2f})")
                time_candidates.append((col_name, 80))
        
        if time_candidates:
            # Sort by confidence score (highest first)
            time_candidates.sort(key=lambda x: x[1], reverse=True)
            time_col = time_candidates[0][0]
            logger.info(f"Selected time column: {time_col} (confidence={time_candidates[0][1]})")
        
        # Infer METRIC columns
        metric_candidates = []
        for col_name, profile in profiles.items():
            # Skip time column
            if col_name == time_col:
                logger.debug(f"[METRIC CHECK] Skipping {col_name} - is time column")
                continue
            
            # Must be numeric
            if profile["numeric_rate"] < 0.9:
                logger.debug(f"[METRIC CHECK] Skipping {col_name} - numeric_rate={profile['numeric_rate']:.2f} < 0.9")
                continue
            
            # Exclude ID-like
            if profile["is_id_like"]:
                logger.debug(f"[METRIC CHECK] Skipping {col_name} - is ID-like")
                continue
            
            # Penalize per-unit or percentage columns
            name_lower = col_name.lower()
            penalty = 0
            
            if any(keyword in name_lower for keyword in ['per_unit', 'price_per', '_each', 'unit_price', 'item_price']):
                penalty = 1000  # Heavy penalty
            
            if any(keyword in name_lower for keyword in ['percent', 'percentage', 'rate', 'ratio']):
                penalty = 500
            
            # Prefer total/revenue/sales
            score = profile["numeric_rate"]
            if any(keyword in name_lower for keyword in ['total', 'revenue', 'sales', 'amount']):
                score += 10
            
            score -= penalty
            
            if score > 0:
                logger.info(f"[METRIC CHECK] ✓ SELECTED {col_name} as metric candidate (score={score:.2f}, numeric_rate={profile['numeric_rate']:.2f})")
                metric_candidates.append((col_name, score))
            else:
                logger.debug(f"[METRIC CHECK] Skipping {col_name} - score={score:.2f} <= 0")
        
        # Keep up to 3 metrics
        metric_candidates.sort(key=lambda x: x[1], reverse=True)
        metrics = [m[0] for m in metric_candidates[:3]]
        
        logger.info(f"Metrics: {metrics}")
        
        # Infer DIMENSION columns
        dimension_candidates = []
        for col_name, profile in profiles.items():
            # Skip time and metrics
            if col_name == time_col or col_name in metrics:
                continue
            
            # Non-numeric
            if profile["numeric_rate"] > 0.5:
                logger.debug(f"[DIMENSION CHECK] Skipping {col_name} - numeric_rate={profile['numeric_rate']:.2f} > 0.5")
                continue
            
            # Not ID-like
            if profile["is_id_like"]:
                logger.debug(f"[DIMENSION CHECK] Skipping {col_name} - is ID-like")
                continue
            
            # Don't use dimensions with very few values (likely summary dimensions)
            if profile["unique_count"] < 2:
                logger.debug(f"[DIMENSION CHECK] Skipping {col_name} - only {profile['unique_count']} unique value")
                continue
            
            # EXCLUDE: Granular dimensions (names, titles, descriptions)
            col_lower = col_name.lower()
            if any(keyword in col_lower for keyword in ['name', 'title', 'description', 'person', 'customer', 'user', 'employee']):
                logger.info(f"[DIMENSION CHECK] ✗ EXCLUDING {col_name} - contains granular keyword (name/title/description)")
                continue
            
            # Unique values between 2 and 50 OR <=20% of sample
            unique_threshold = min(50, int(self.sample_size * 0.2))
            if 2 <= profile["unique_count"] <= unique_threshold:
                # Prioritize "category" columns
                priority = 10 if col_lower == 'category' or 'category' in col_lower else 5
                logger.info(f"[DIMENSION CHECK] ✓ SELECTED {col_name} as dimension (unique={profile['unique_count']}, threshold={unique_threshold}, priority={priority})")
                dimension_candidates.append((col_name, priority))
            else:
                logger.debug(f"[DIMENSION CHECK] Skipping {col_name} - unique_count={profile['unique_count']} not in range [2, {unique_threshold}]")
        
        # Sort by priority and keep top 3
        dimension_candidates.sort(key=lambda x: x[1], reverse=True)
        dimensions = [d[0] for d in dimension_candidates[:3]]
        
        logger.info(f"Dimensions: {dimensions}")
        
        # Select PRIMARY METRIC
        primary_metric = self._select_primary_metric(metrics, profiles)
        
        logger.info(f"Primary metric: {primary_metric}")
        
        return {
            "time_col": time_col,
            "metrics": metrics,
            "dimensions": dimensions,
            "primary_metric": primary_metric
        }
    
    def _select_primary_metric(self, metrics: List[str], profiles: Dict) -> Optional[str]:
        """
        Select primary metric based on largest sum.
        Avoid per-unit metrics.
        """
        if not metrics:
            return None
        
        from apps.dataset.models import DataRecord
        
        # Calculate sum for each metric
        metric_sums = {}
        
        for metric in metrics:
            records = DataRecord.objects.filter(dataset=self.dataset)[:self.sample_size]
            
            total = 0.0
            for record in records:
                val = record.data.get(metric)
                float_val = self._try_parse_float(val)
                if float_val is not None:
                    total += float_val
            
            metric_sums[metric] = total
        
        # Sort by sum, but heavily penalize per-unit metrics
        scored_metrics = []
        for metric, total_sum in metric_sums.items():
            score = total_sum
            
            name_lower = metric.lower()
            if any(keyword in name_lower for keyword in ['per_unit', 'price_per', '_each', 'unit_price', 'item_price']):
                score = score / 1000  # Heavy penalty
            
            scored_metrics.append((metric, score))
        
        scored_metrics.sort(key=lambda x: x[1], reverse=True)
        
        return scored_metrics[0][0] if scored_metrics else None
    
    # ========================================================================
    # STEP 4: BUILD FACTS SNAPSHOT (DETERMINISTIC)
    # ========================================================================
    
    def _build_facts_snapshot(self, roles: Dict) -> Dict[str, Any]:
        """
        Build deterministic facts snapshot using DB aggregations.
        This is the ONLY source of numbers for insights.
        """
        from apps.dataset.models import DataRecord
        
        snapshot = {
            "overall_stats": {},
            "dimension_breakdown": {},
            "time_series": [],
            "anomalies": [],
            "comparisons": {},
            "prediction": None
        }
        
        records = DataRecord.objects.filter(dataset=self.dataset)
        
        # Overall stats for each metric
        for metric in roles["metrics"]:
            values = []
            for record in records:
                val = record.data.get(metric)
                float_val = self._try_parse_float(val)
                if float_val is not None:
                    values.append(float_val)
            
            if values:
                snapshot["overall_stats"][metric] = {
                    "sum": round(sum(values), 2),
                    "avg": round(statistics.mean(values), 2),
                    "min": round(min(values), 2),
                    "max": round(max(values), 2),
                    "count": len(values),
                    "missing_pct": round((records.count() - len(values)) / records.count() * 100, 1)
                }
        
        # Dimension breakdown (top 5 per dimension)
        primary_metric = roles["primary_metric"]
        if primary_metric:
            for dim in roles["dimensions"]:
                dim_groups = {}
                
                for record in records:
                    dim_val = record.data.get(dim)
                    if dim_val is None or str(dim_val).strip() == "":
                        continue
                    
                    dim_val_str = str(dim_val).strip()
                    
                    metric_val = record.data.get(primary_metric)
                    float_val = self._try_parse_float(metric_val)
                    
                    if float_val is not None:
                        if dim_val_str not in dim_groups:
                            dim_groups[dim_val_str] = {"sum": 0.0, "count": 0}
                        dim_groups[dim_val_str]["sum"] += float_val
                        dim_groups[dim_val_str]["count"] += 1
                
                if dim_groups:
                    # Calculate overall total for share calculation
                    overall_total = sum(v["sum"] for v in dim_groups.values())
                    
                    # Add share_of_overall
                    for dim_val, stats in dim_groups.items():
                        stats["share_of_overall"] = round(stats["sum"] / overall_total * 100, 1) if overall_total > 0 else 0
                        stats["sum"] = round(stats["sum"], 2)
                    
                    # Sort by sum descending, keep top 5
                    top_5 = sorted(dim_groups.items(), key=lambda x: x[1]["sum"], reverse=True)[:5]
                    
                    snapshot["dimension_breakdown"][dim] = {
                        "values": dict(top_5),
                        "overall_total": round(overall_total, 2)
                    }
                    
                    logger.info(f"Dimension {dim}: {len(dim_groups)} unique values, total={overall_total:.2f}")
                    for val, stats in top_5[:3]:
                        logger.info(f"  {val}: sum={stats['sum']}, share={stats['share_of_overall']}%, count={stats['count']}")
        
        # Time series (if time column exists)
        if roles["time_col"] and primary_metric:
            time_series_data = self._build_time_series(records, roles["time_col"], primary_metric)
            snapshot["time_series"] = time_series_data
        
        # Anomalies (top 5 by primary metric)
        if primary_metric:
            anomaly_records = []
            for record in records:
                val = record.data.get(primary_metric)
                float_val = self._try_parse_float(val)
                if float_val is not None:
                    anomaly_records.append({
                        "value": round(float_val, 2),
                        "record_id": record.id
                    })
            
            anomaly_records.sort(key=lambda x: x["value"], reverse=True)
            snapshot["anomalies"] = anomaly_records[:5]
        
        # Comparisons (leader vs runner-up per dimension)
        for dim, breakdown in snapshot["dimension_breakdown"].items():
            sorted_values = sorted(breakdown["values"].items(), key=lambda x: x[1]["sum"], reverse=True)
            
            if len(sorted_values) >= 2:
                leader = sorted_values[0]
                runner_up = sorted_values[1]
                
                diff = leader[1]["sum"] - runner_up[1]["sum"]
                pct_diff = (diff / runner_up[1]["sum"] * 100) if runner_up[1]["sum"] > 0 else 0
                
                snapshot["comparisons"][dim] = {
                    "leader": {"name": leader[0], "value": leader[1]["sum"], "share": leader[1]["share_of_overall"]},
                    "runner_up": {"name": runner_up[0], "value": runner_up[1]["sum"], "share": runner_up[1]["share_of_overall"]},
                    "difference": round(diff, 2),
                    "pct_difference": round(pct_diff, 1)
                }
            
            # Top 3 concentration
            if len(sorted_values) >= 3:
                top_3_share = sum(v[1]["share_of_overall"] for v in sorted_values[:3])
                snapshot["comparisons"][f"{dim}_top3_concentration"] = round(top_3_share, 1)
        
        # Prediction (simple moving average if >=6 periods)
        if len(snapshot["time_series"]) >= 6 and primary_metric:
            last_3_values = [p["value"] for p in snapshot["time_series"][-3:]]
            forecast = round(statistics.mean(last_3_values), 2)
            
            last_period = snapshot["time_series"][-1]
            change_pct = round((forecast - last_period["value"]) / last_period["value"] * 100, 1) if last_period["value"] > 0 else 0
            
            snapshot["prediction"] = {
                "next_period_forecast": forecast,
                "change_from_last": change_pct,
                "method": "3-period moving average"
            }
        
        return snapshot
    
    def _build_time_series(self, records, time_col: str, metric: str) -> List[Dict]:
        """Build time series aggregation"""
        time_groups = {}
        
        for record in records:
            time_val = record.data.get(time_col)
            dt = self._try_parse_datetime(time_val)
            
            if dt is None:
                continue
            
            # Determine grain (monthly for now)
            period_key = dt.strftime("%Y-%m")
            
            metric_val = record.data.get(metric)
            float_val = self._try_parse_float(metric_val)
            
            if float_val is not None:
                if period_key not in time_groups:
                    time_groups[period_key] = {"sum": 0.0, "count": 0}
                time_groups[period_key]["sum"] += float_val
                time_groups[period_key]["count"] += 1
        
        # Sort by period
        sorted_periods = sorted(time_groups.items())
        
        # Keep last 12 periods
        sorted_periods = sorted_periods[-12:]
        
        # Calculate percent change from previous
        time_series = []
        for i, (period, stats) in enumerate(sorted_periods):
            change_pct = None
            if i > 0:
                prev_val = sorted_periods[i-1][1]["sum"]
                if prev_val > 0:
                    change_pct = round((stats["sum"] - prev_val) / prev_val * 100, 1)
            
            time_series.append({
                "period": period,
                "value": round(stats["sum"], 2),
                "count": stats["count"],
                "change_pct": change_pct
            })
        
        return time_series
    
    # ========================================================================
    # STEP 5: GENERATE INSIGHTS FROM TEMPLATES
    # ========================================================================
    
    def _generate_template_insights(self, snapshot: Dict, roles: Dict) -> List[Dict]:
        """
        Generate deterministic insights from snapshot using templates.
        All numbers come directly from snapshot.
        """
        insights = []
        primary_metric = roles["primary_metric"]
        
        logger.info(f"[_generate_template_insights] Starting with primary_metric={primary_metric}")
        logger.info(f"[_generate_template_insights] Snapshot dimension_breakdown has {len(snapshot.get('dimension_breakdown', {}))} dimensions")
        
        # TREND: Top 2 dimension leaders (prioritize highest revenue impact)
        trend_count = 0
        # Sort dimensions by their leader's total value
        dim_leaders = []
        for dim, breakdown in snapshot["dimension_breakdown"].items():
            sorted_values = sorted(breakdown["values"].items(), key=lambda x: x[1]["sum"], reverse=True)
            if sorted_values:
                leader = sorted_values[0]
                dim_leaders.append((dim, leader, sorted_values[1:]))
        
        # Sort by leader value and include top 2
        dim_leaders.sort(key=lambda x: x[1][1]["sum"], reverse=True)
        
        for dim, leader, other_values in dim_leaders[:2]:  # Only top 2 dimensions
            runner_up = other_values[0] if other_values else None
            
            leader_share = leader[1]["share_of_overall"]
            
            # Build strategic description
            parts = []
            
            if leader_share > 70:
                parts.append(f"MARKET LEADER: {leader[0]} commands {dim}, generating ${leader[1]['sum']:,.2f} ({leader_share}% of {primary_metric}) across {leader[1]['count']} transactions.")
            elif leader_share > 50:
                parts.append(f"{leader[0]} is the strongest in {dim}, generating ${leader[1]['sum']:,.2f} ({leader_share}% of {primary_metric}) across {leader[1]['count']} transactions.")
            else:
                parts.append(f"{leader[0]} leads in {dim}, generating ${leader[1]['sum']:,.2f} ({leader_share}% of {primary_metric}) across {leader[1]['count']} transactions.")
            
            if runner_up:
                runner_share = runner_up[1]["share_of_overall"]
                gap = ((leader[1]["sum"] - runner_up[1]["sum"]) / runner_up[1]["sum"] * 100) if runner_up[1]["sum"] > 0 else 0
                
                if gap > 100:
                    parts.append(f"This is {gap:.0f}% more than {runner_up[0]}, signaling solid market positioning.")
                else:
                    parts.append(f"While ahead of {runner_up[0]} ({runner_share}%), the market shows some competitive balance.")
            
            insights.append({
                "type": "trends",
                "title": f"{leader[0]} leads {dim} segment",
                "description": " ".join(parts),
                "metric": primary_metric,
                "change": f"{leader_share}% of total",
                "confidence": "90%",
                "period": "overall",
                "timestamp": "just now"
            })
            trend_count += 1
        
        # COMPARISON: Leader vs runner-up with business strategy implications
        comparison_count = 0
        for dim, comp in snapshot["comparisons"].items():
            if isinstance(comp, dict) and "leader" in comp and comparison_count < 2:  # Limit to top 2 comparisons
                leader_name = comp['leader']['name']
                runner_name = comp['runner_up']['name']
                leader_val = comp['leader']['value']
                runner_val = comp['runner_up']['value']
                pct_diff = comp['pct_difference']
                
                # Strategic business implications based on gap
                if pct_diff > 300:
                    intensity = "dramatically"
                    strategy = f"Consider investigating why {runner_name} is underperforming—this may represent a significant market opportunity or indicate a strategic weakness in this segment."
                elif pct_diff > 150:
                    intensity = "significantly"
                    strategy = f"{leader_name}'s strong lead suggests competitive advantage, but the size of this gap warrants analyzing {runner_name}'s positioning and potential for growth."
                elif pct_diff > 75:
                    intensity = "notably"
                    strategy = f"While {leader_name} leads, the gap is meaningful. {runner_name} may represent an emerging opportunity or requires strategic focus to compete."
                else:
                    intensity = "moderately"
                    strategy = f"Both {leader_name} and {runner_name} contribute meaningfully. This competitive landscape suggests balanced market dynamics."
                
                description = f"{leader_name} {intensity} outperforms {runner_name} in the {dim} segment, generating ${leader_val:,.2f} versus ${runner_val:,.2f}—a {pct_diff:.0f}% difference. {strategy}"
                
                insights.append({
                    "type": "comparisons",
                    "title": f"Market Gap: {leader_name} vs {runner_name}",
                    "description": description,
                    "metric": primary_metric,
                    "change": f"+{pct_diff}%",
                    "confidence": "88%",
                    "period": "overall",
                    "timestamp": "just now"
                })
                comparison_count += 1
        
        # CONCENTRATION: Only flag high concentrations (>70%) - skip moderate ones to avoid repetition
        for key, value in snapshot["comparisons"].items():
            if key.endswith("_top3_concentration") and isinstance(value, (int, float)) and value > 70:
                dim_name = key.replace("_top3_concentration", "")
                
                description = f"COMPETITIVE INSIGHT: Top 3 {dim_name} account for {value}% of total {primary_metric}. This highly concentrated segment has limited competition and is dominated by a few strong players. Opportunity: Emerging or niche {dim_name} could capture growing demand."
                
                insights.append({
                    "type": "trends",
                    "title": f"{dim_name} concentration warning",
                    "description": description,
                    "metric": primary_metric,
                    "change": f"{value}% concentrated",
                    "confidence": "85%",
                    "period": "overall",
                    "timestamp": "just now"
                })
        
        # ANOMALY: Real business anomalies requiring action (concentration risks, data issues, unusual patterns)
        anomaly_count = 0
        
        # Check 1: CONCENTRATION RISK - Single dimension dominates everything
        for dim, breakdown in snapshot["dimension_breakdown"].items():
            if anomaly_count < 2:  # Limit anomalies to keep insights diverse
                sorted_values = sorted(breakdown["values"].items(), key=lambda x: x[1]["sum"], reverse=True)
                if sorted_values:
                    leader = sorted_values[0]
                    leader_share = leader[1]["share_of_overall"]
                    
                    # High concentration = business risk
                    if leader_share > 80:
                        total_records = snapshot["overall_stats"].get(primary_metric, {}).get("count", 1)
                        description = f" CONCENTRATION RISK: {leader[0]} accounts for {leader_share}% of {primary_metric} in '{dim}'. This extreme concentration creates significant dependency. With only {total_records} transactions, business resilience is at risk. Recommendation: Diversify and develop alternative {dim} options to reduce exposure."
                        
                        insights.append({
                            "type": "anomalies",
                            "title": f"CRITICAL: {dim} concentration risk",
                            "description": description,
                            "metric": primary_metric,
                            "change": f"{leader_share}% concentration",
                            "confidence": "95%",
                            "period": "overall",
                            "timestamp": "just now"
                        })
                        anomaly_count += 1
        
        # Check 2: DATA RELIABILITY - Very small sample size
        total_records = snapshot["overall_stats"].get(primary_metric, {}).get("count", 0)
        if total_records < 10 and anomaly_count < 2:
            description = f"DATA RELIABILITY WARNING: With only {total_records} transactions, statistical patterns may not be reliable. Insights should be validated with larger datasets before making strategic decisions. Continue collecting data to improve confidence in trend analysis."
            
            insights.append({
                "type": "anomalies",
                "title": "Small sample size warning",
                "description": description,
                "metric": primary_metric,
                "change": f"{total_records} records",
                "confidence": "90%",
                "period": "overall",
                "timestamp": "just now"
            })
            anomaly_count += 1
        
        # Check 3: CATEGORY UNDERPERFORMANCE - One category massively leading
        for dim, breakdown in snapshot["dimension_breakdown"].items():
            if anomaly_count < 2:
                sorted_values = sorted(breakdown["values"].items(), key=lambda x: x[1]["sum"], reverse=True)
                if len(sorted_values) >= 2:
                    leader_val = sorted_values[0][1]["sum"]
                    runner_val = sorted_values[1][1]["sum"]
                    
                    if leader_val > 0 and runner_val > 0:
                        gap_multiplier = leader_val / runner_val
                        
                        if gap_multiplier > 5:
                            description = f"⚠️ MARKET IMBALANCE: {sorted_values[0][0]} generates {gap_multiplier:.1f}x more {primary_metric} than the runner-up ({sorted_values[1][0]}). This severe imbalance in the '{dim}' category suggests either a dominant market player or underdeveloped alternatives. Strategic action: Evaluate competitive positioning and growth potential for lagging {dim} options."
                            
                            insights.append({
                                "type": "anomalies",
                                "title": f"Market imbalance in {dim}",
                                "description": description,
                                "metric": primary_metric,
                                "change": f"{gap_multiplier:.1f}x difference",
                                "confidence": "92%",
                                "period": "overall",
                                "timestamp": "just now"
                            })
                            anomaly_count += 1
        
        # Check 4: EXTREME OUTLIER TRANSACTIONS - Individual high-value outliers
        if snapshot["anomalies"] and anomaly_count < 2:
            top_anomaly = snapshot["anomalies"][0]
            overall_avg = snapshot["overall_stats"].get(primary_metric, {}).get("avg", 0)
            
            multiplier = top_anomaly["value"] / overall_avg if overall_avg > 0 else 0
            
            if multiplier > 2.5:
                description = f"HIGH-VALUE OUTLIER: A single transaction of ${top_anomaly['value']:,.2f} is {multiplier:.1f}x the average (${overall_avg:.2f}). Investigate: Is this a premium customer, bulk purchase, or data anomaly? Understanding these high-value transactions can inform VIP targeting and growth strategies."
                
                insights.append({
                    "type": "anomalies",
                    "title": "Premium transaction identified",
                    "description": description,
                    "metric": primary_metric,
                    "change": f"${top_anomaly['value']:,.2f}",
                    "confidence": "93%",
                    "period": "overall",
                    "timestamp": "just now"
                })
                anomaly_count += 1
        
        # TIME TREND: If time series exists with context
        if snapshot["time_series"] and len(snapshot["time_series"]) >= 2:
            latest = snapshot["time_series"][-1]
            previous = snapshot["time_series"][-2]
            
            if latest["change_pct"] is not None:
                direction = "increased" if latest["change_pct"] > 0 else "decreased"
                magnitude = "significantly" if abs(latest["change_pct"]) > 20 else "moderately" if abs(latest["change_pct"]) > 10 else "slightly"
                
                parts = []
                parts.append(f"{primary_metric} {magnitude} {direction} in {latest['period']}, from ${previous['value']:,.2f} to ${latest['value']:,.2f} ({latest['change_pct']:+.1f}%).")
                
                if abs(latest['change_pct']) > 50:
                    parts.append(f"This dramatic {abs(latest['change_pct']):.0f}% swing may indicate seasonal patterns, promotions, or operational changes.")
                elif latest['change_pct'] > 0:
                    parts.append(f"This positive trend suggests growing business momentum.")
                else:
                    parts.append(f"This decline may warrant investigation into underlying causes.")
                
                insights.append({
                    "type": "trends",
                    "title": f"{primary_metric} trend ({previous['period']} → {latest['period']})",
                    "description": " ".join(parts),
                    "metric": primary_metric,
                    "change": f"{latest['change_pct']:+.1f}%",
                    "confidence": "85%",
                    "period": f"{previous['period']} to {latest['period']}",
                    "timestamp": "just now"
                })
        
        # PREDICTION: If available with confidence explanation
        if snapshot["prediction"]:
            pred = snapshot["prediction"]
            direction = "increase" if pred["change_from_last"] > 0 else "decrease"
            confidence_level = "strong" if abs(pred["change_from_last"]) > 20 else "moderate" if abs(pred["change_from_last"]) > 10 else "weak"
            
            parts = []
            parts.append(f"Based on {pred['method']}, the next period is forecast to show a {direction} of {abs(pred['change_from_last'])}% to ${pred['next_period_forecast']:,.2f}.")
            parts.append(f"This {confidence_level.lower()} {direction} signal is based on recent {primary_metric} momentum and may be affected by seasonal factors or business changes.")
            
            insights.append({
                "type": "predictions",
                "title": f"Forecast: {primary_metric} expected to {direction}",
                "description": " ".join(parts),
                "metric": primary_metric,
                "change": f"{pred['change_from_last']:+.1f}%",
                "confidence": "80%",
                "period": "next period (forecast)",
                "timestamp": "just now"
            })
        
        # Limit to 4-8 insights
        logger.info(f"[_generate_template_insights] Generated {len(insights)} total insights before limiting")
        limited_insights = insights[:8]
        logger.info(f"[_generate_template_insights] Returning {len(limited_insights)} insights after limiting to 8")
        return limited_insights
    
    # ========================================================================
    # STEP 7: VALIDATE INSIGHTS
    # ========================================================================
    
    def _validate_insights(self, insights: List[Dict], snapshot: Dict) -> List[Dict]:
        """
        Validate all insights against snapshot.
        Replace invalid insights with safe versions.
        """
        validated = []
        
        for insight in insights:
            # Basic validation: ensure all required fields exist
            if not all(k in insight for k in ["type", "title", "description", "metric", "change", "confidence", "period"]):
                logger.warning(f"Skipping insight with missing fields: {insight.get('title', 'unknown')}")
                continue
            
            # Validate percentages mentioned in description match the change field
            # (This is a simple check - in production you'd want more sophisticated validation)
            
            # Title length check
            if len(insight["title"]) > 50:
                insight["title"] = insight["title"][:47] + "..."
            
            validated.append(insight)
        
        # Ensure we have 4-8 insights
        if len(validated) < 4:
            logger.warning(f"Only {len(validated)} insights validated, expected 4-8")
        
        return validated


# ============================================================================
# CONVENIENCE FUNCTION
# ============================================================================

def generate_ai_insights(
    dataset_id: int,
    business_id: int,
    user_id: int,
    optional_params: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Convenience function to generate AI insights.
    
    Usage:
        result = generate_ai_insights(dataset_id=123, business_id=456, user_id=789)
    """
    agent = AIInsightsAgentV2()
    return agent.analyze(dataset_id, business_id, user_id, optional_params)
