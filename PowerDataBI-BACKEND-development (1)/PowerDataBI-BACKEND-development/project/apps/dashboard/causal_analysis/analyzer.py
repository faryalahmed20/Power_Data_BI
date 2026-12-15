"""Core causal analysis logic"""

import logging
from math import sqrt

logger = logging.getLogger(__name__)


class ColumnValidationError(ValueError):
    """Exception raised when outcome column validation fails"""
    
    def __init__(self, message, requested_column=None, suggestions=None, available_columns=None, column_exists=True):
        super().__init__(message)
        self.requested_column = requested_column
        self.suggestions = suggestions or []
        self.available_columns = available_columns or []
        self.column_exists = column_exists


class CausalAnalyzer:
    """Performs causal analysis on dataset to identify drivers and generate scenarios"""
    
    def __init__(self, dataset, outcome_column=None):
        """
        Initialize analyzer with dataset and outcome variable
        
        Args:
            dataset: Dataset model instance
            outcome_column: Name of the outcome column to analyze (optional - will auto-select)
        """
        self.dataset = dataset
        self.outcome_column = outcome_column
        self.records = []
        self.numeric_columns = []
        self.candidate_driver_columns = []
        self.column_meta = {}
        self.drivers = []
        self.warnings = []
        self.auto_selected_outcome = False

    def _is_identifier_like(self, column_name, values):
        """
        Heuristic to detect identifier-like columns that should not be drivers.
        
        Identifiers are columns that uniquely identify records (IDs, codes, etc)
        rather than business metrics (sales, returns, costs, etc).
        """
        name = (column_name or "").lower()
        
        # Check for identifier keywords
        identifier_keywords = ["_id", "id", "code", "uuid", "invoice"]
        # Note: Removed "order" as it's often used in "total orders", "best order", etc.
        identifier_hit = any(k in name for k in identifier_keywords)
        
        # Check for business metric keywords that should NEVER be considered identifiers
        business_metric_keywords = [
            "total", "sales", "revenue", "amount", "value", "price", "cost",
            "profit", "earnings", "return", "discount", "margin", "quantity",
            "units", "count", "qty", "volume", "income", "expense"
        ]
        is_business_metric = any(k in name for k in business_metric_keywords)
        
        # If it's a known business metric, it's definitely not an identifier
        if is_business_metric:
            return False
        
        non_null = [v for v in values if v is not None]
        if not non_null:
            return identifier_hit

        unique_ratio = len(set(non_null)) / len(non_null)
        integer_like = all(float(v).is_integer() for v in non_null if isinstance(v, (int, float)))

        # Identifier pattern: has ID keywords AND high uniqueness
        if identifier_hit and unique_ratio > 0.8:
            return True
            
        # Very high uniqueness with integers could be ID (but not if it's a business metric)
        # Only consider this if it has actual identifier keywords
        if identifier_hit and unique_ratio > 0.95 and integer_like:
            return True
            
        return False

    def _looks_derived_outcome(self):
        """Heuristic warning when selected outcome appears computed/derived."""
        outcome_name = (self.outcome_column or "").lower()
        if not any(k in outcome_name for k in ["total", "amount", "price", "revenue", "cost"]):
            return False

        numeric_lower = [col.lower() for col in self.numeric_columns if col != self.outcome_column]
        has_quantity_like = any("qty" in c or "quantity" in c or "count" in c for c in numeric_lower)
        has_price_like = any("price" in c or "unit" in c or "rate" in c for c in numeric_lower)
        return has_quantity_like and has_price_like

    def _is_time_or_identifier_column(self, column_name):
        meta = self.column_meta.get(column_name, {})
        role = (meta.get("semantic_role") or "").lower()
        return role in {"identifier", "time", "datetime", "timestamp"}

    def _is_quantity_like(self, column_name):
        name = (column_name or "").lower()
        return any(k in name for k in ["qty", "quantity", "count", "units", "num", "number"])

    def _is_price_like(self, column_name):
        name = (column_name or "").lower()
        return any(k in name for k in ["price", "rate", "unit_price", "per_unit"])

    def _is_total_like(self, column_name):
        name = (column_name or "").lower()
        return any(k in name for k in ["total", "amount", "revenue", "sales", "gross", "net"])

    def _is_potential_leakage_driver(self, driver_col):
        outcome = self.outcome_column or ""
        driver = driver_col or ""

        if self._is_time_or_identifier_column(driver):
            return True

        has_quantity = any(self._is_quantity_like(col) for col in self.numeric_columns)
        has_price = any(self._is_price_like(col) for col in self.numeric_columns)
        has_total = any(self._is_total_like(col) for col in self.numeric_columns)

        if self._is_quantity_like(outcome) and (self._is_price_like(driver) or self._is_total_like(driver)):
            return has_price and has_total

        if self._is_price_like(outcome) and (self._is_quantity_like(driver) or self._is_total_like(driver)):
            return has_quantity and has_total

        if self._is_total_like(outcome) and (self._is_quantity_like(driver) or self._is_price_like(driver)):
            return has_quantity and has_price

        return False

    def _format_effect_text(self, value):
        abs_val = abs(float(value))
        if abs_val >= 100:
            return f"{abs_val:.1f}"
        if abs_val >= 1:
            return f"{abs_val:.2f}"
        if abs_val >= 0.01:
            return f"{abs_val:.3f}"
        return f"{abs_val:.4f}"

    def _to_float(self, value):
        """Convert value to float when possible, otherwise return None.
        
        Handles various formats including:
        - Currency: "$100.50", "100.50 USD", "€50.25"
        - Thousands: "1,000.50", "1.000,50"
        - Percentages: "50%"
        """
        if value is None:
            return None
        if isinstance(value, bool):
            return float(int(value))
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            stripped = value.strip()
            if stripped == "":
                return None
            
            try:
                # Remove common currency symbols and units
                cleaned = stripped
                for symbol in ["$", "€", "¥", "£", "₹", "%", "USD", "EUR", "GBP"]:
                    cleaned = cleaned.replace(symbol, "").strip()
                
                # Handle European format (comma as decimal separator)
                # Only if there's exactly one comma and multiple digits after it
                if "," in cleaned and "." not in cleaned:
                    parts = cleaned.split(",")
                    if len(parts) == 2 and len(parts[1]) <= 3:
                        cleaned = cleaned.replace(",", ".")
                else:
                    # Remove thousands separators (commas)
                    cleaned = cleaned.replace(",", "")
                
                if cleaned == "":
                    return None
                return float(cleaned)
            except (ValueError, AttributeError):
                return None
        return None

    def _paired_values(self, x_col, y_col):
        """Get aligned numeric pairs from records for two columns."""
        pairs = []
        for row in self.records:
            x_val = self._to_float(row.get(x_col))
            y_val = self._to_float(row.get(y_col))
            if x_val is None or y_val is None:
                continue
            pairs.append((x_val, y_val))
        return pairs

    def _mean(self, values):
        if not values:
            return 0.0
        return sum(values) / len(values)

    def _variance(self, values):
        if len(values) < 2:
            return 0.0
        avg = self._mean(values)
        return sum((x - avg) ** 2 for x in values) / len(values)

    def _std(self, values):
        return sqrt(self._variance(values))

    def _pearson(self, x_values, y_values):
        """Compute Pearson correlation without external dependencies."""
        if len(x_values) < 2 or len(y_values) < 2:
            return 0.0

        x_mean = self._mean(x_values)
        y_mean = self._mean(y_values)

        numerator = sum((x - x_mean) * (y - y_mean) for x, y in zip(x_values, y_values))
        x_den = sqrt(sum((x - x_mean) ** 2 for x in x_values))
        y_den = sqrt(sum((y - y_mean) ** 2 for y in y_values))

        if x_den == 0 or y_den == 0:
            return 0.0
        return numerator / (x_den * y_den)

    def _slope(self, x_values, y_values):
        """Simple linear slope (y = a + b*x), returns b."""
        if len(x_values) < 2:
            return 0.0
        x_mean = self._mean(x_values)
        y_mean = self._mean(y_values)
        numerator = sum((x - x_mean) * (y - y_mean) for x, y in zip(x_values, y_values))
        denominator = sum((x - x_mean) ** 2 for x in x_values)
        if denominator == 0:
            return 0.0
        return numerator / denominator
    
    def _find_similar_columns(self, target_column, available_columns, max_suggestions=3):
        """Find similar column names using basic string matching."""
        if not available_columns:
            return []
        
        target_lower = target_column.lower()
        target_words = set(target_lower.replace('_', ' ').split())
        
        similarities = []
        for col in available_columns:
            col_lower = col.lower()
            col_words = set(col_lower.replace('_', ' ').split())
            
            # Calculate similarity score
            score = 0
            
            # Exact match
            if col_lower == target_lower:
                score = 100
            # Substring match
            elif target_lower in col_lower or col_lower in target_lower:
                score = 80
            # Word overlap
            else:
                common_words = target_words.intersection(col_words)
                if common_words:
                    score = 50 + (len(common_words) * 10)
            
            if score > 0:
                similarities.append((col, score))
        
        # Sort by score and return top suggestions
        similarities.sort(key=lambda x: x[1], reverse=True)
        return [col for col, _ in similarities[:max_suggestions]]
        
    def extract_data(self):
        """Extract data from DataRecords as list of row dicts."""
        try:
            records = list(self.dataset.records.all().values_list("data", flat=True))
            if not records:
                raise ValueError("No records found in dataset")

            self.records = records
            logger.info("Extracted %s records", len(self.records))
            return True
        except Exception as e:
            logger.error(f"Failed to extract data: {str(e)}")
            raise
    
    def identify_numeric_columns(self):
        """Identify numeric columns using metadata first, then fallback inference from values."""
        try:
            schema = self.dataset.schema
            column_metadata = schema.column_metadata.all()

            self.column_meta = {
                col.column_name: {
                    "data_type": col.data_type,
                    "semantic_role": col.semantic_role,
                }
                for col in column_metadata
            }

            all_columns = set()
            for row in self.records:
                all_columns.update(row.keys())

            numeric_columns = []
            conversion_stats = {}  # Track conversion success per column
            
            for col in all_columns:
                meta = self.column_meta.get(col, {})
                if meta.get("data_type") == "numeric":
                    numeric_columns.append(col)
                    continue

                values = [self._to_float(row.get(col)) for row in self.records]
                present = [v for v in values if v is not None]
                
                if not present:
                    conversion_stats[col] = {"ratio": 0.0, "count": 0}
                    continue

                numeric_ratio = len(present) / max(len(self.records), 1)
                conversion_stats[col] = {"ratio": numeric_ratio, "count": len(present)}
                
                # Lowered threshold to 0.5 (50%) to handle columns with some missing/formatting issues
                if numeric_ratio >= 0.5:
                    numeric_columns.append(col)

            self.numeric_columns = sorted(set(numeric_columns))

            self.candidate_driver_columns = []
            for col in self.numeric_columns:
                # Exclude the outcome column explicitly
                if col == self.outcome_column:
                    continue

                values = [self._to_float(row.get(col)) for row in self.records]
                present = [v for v in values if v is not None]
                if len(present) < 5:
                    continue

                if self._std(present) == 0:
                    continue

                meta = self.column_meta.get(col, {})
                if self._is_time_or_identifier_column(col) or self._is_identifier_like(col, present):
                    self.warnings.append(f"Excluded identifier-like column: {col}")
                    continue

                if self._is_potential_leakage_driver(col):
                    self.warnings.append(f"Excluded derived/leaky driver column: {col}")
                    continue

                self.candidate_driver_columns.append(col)

            logger.info(
                "Identified %s numeric columns and %s candidate drivers",
                len(self.numeric_columns),
                len(self.candidate_driver_columns),
            )

            return self.numeric_columns
        except Exception as e:
            logger.error(f"Failed to identify numeric columns: {str(e)}")
            raise
    
    def auto_select_outcome_column(self):
        """
        Automatically select the best outcome column using domain-agnostic
        statistical scoring. Works across any dataset niche.

        Scoring (normalized to [0,1] then combined):
          - Correlation Centrality (0.75): column most correlated with all others
            on average — i.e. the most "connected" variable in the data.
          - Coefficient of Variation (0.25): prefers columns with meaningful
            spread relative to their magnitude.

        Columns are pre-filtered to remove identifiers, timestamps, binary and
        near-constant columns before scoring.
        """
        if not self.records:
            return None

        all_columns = set()
        for row in self.records[:10]:
            all_columns.update(row.keys())

        if not all_columns:
            return None

        EXCLUDE_PATTERNS = [
            "_id", " id", "uuid", "index", "idx",
            "date", "time", "created", "updated", "timestamp",
            "year", "month", "day", "hour", "week",
        ]

        # --- Build numeric candidate pool ---
        candidates = {}
        for col in all_columns:
            if any(p in col.lower() for p in EXCLUDE_PATTERNS):
                continue

            values = [self._to_float(row.get(col)) for row in self.records]
            present = [v for v in values if v is not None]

            if len(present) < max(5, len(self.records) * 0.3):
                continue
            if self._is_identifier_like(col, present):
                continue
            if len(set(present)) <= 2:  # binary column
                continue
            if self._std(present) < 1e-9:  # near-constant
                continue

            candidates[col] = present

        if not candidates:
            return self._fallback_any_numeric(all_columns)

        col_list = list(candidates.keys())

        if len(col_list) == 1:
            logger.info(f"Only one valid candidate — auto-selected: '{col_list[0]}'")
            return col_list[0]

        # --- Score 1: Correlation Centrality ---
        # Average |pearson| of each column with every other candidate
        centrality = {}
        for col in col_list:
            corrs = []
            for other in col_list:
                if other == col:
                    continue
                pairs = [
                    (self._to_float(row.get(col)), self._to_float(row.get(other)))
                    for row in self.records
                ]
                pairs = [(x, y) for x, y in pairs if x is not None and y is not None]
                if len(pairs) < 5:
                    continue
                r = abs(self._pearson([p[0] for p in pairs], [p[1] for p in pairs]))
                corrs.append(r)
            centrality[col] = self._mean(corrs) if corrs else 0.0

        # --- Score 2: Coefficient of Variation ---
        cv_scores = {
            col: self._std(vals) / (abs(self._mean(vals)) + 1e-9)
            for col, vals in candidates.items()
        }

        # --- Normalize both scores to [0, 1] ---
        def _normalize(scores):
            vals = list(scores.values())
            mn, mx = min(vals), max(vals)
            if mx == mn:
                return {k: 0.5 for k in scores}
            return {k: (v - mn) / (mx - mn) for k, v in scores.items()}

        c_norm = _normalize(centrality)
        v_norm = _normalize(cv_scores)

        # --- Combined score ---
        final_scores = {
            col: 0.75 * c_norm[col] + 0.25 * v_norm[col]
            for col in col_list
        }

        best = max(final_scores, key=final_scores.get)
        sorted_cols = sorted(final_scores, key=final_scores.get, reverse=True)

        logger.info(
            f"Auto-selected outcome column: '{best}' "
            f"(centrality={centrality[best]:.3f}, cv={cv_scores[best]:.3f})"
        )
        if len(sorted_cols) > 1:
            logger.info(
                f"Other candidates: "
                f"{[(c, round(final_scores[c], 3)) for c in sorted_cols[1:4]]}"
            )

        return best

    def _fallback_any_numeric(self, all_columns):
        """Return first non-identifier numeric column as last-resort fallback."""
        for col in all_columns:
            try:
                values = [self._to_float(row.get(col)) for row in self.records]
                present = [v for v in values if v is not None]
                if present and not self._is_identifier_like(col, present):
                    logger.info(f"Auto-selected outcome column (fallback): '{col}'")
                    return col
            except Exception:
                continue
        logger.error(f"Could not auto-select any column from: {list(all_columns)}")
        return None
    
    def auto_select_outcome_column_if_needed(self):
        """
        Auto-select outcome column early if not provided.
        This ensures we know which column to exclude from drivers before identifying them.
        """
        if not self.outcome_column:
            self.outcome_column = self.auto_select_outcome_column()
            if not self.outcome_column:
                # Get all columns for error message
                all_columns = set()
                for row in self.records[:10]:
                    all_columns.update(row.keys())
                
                error_msg = "Could not automatically select an outcome column."
                error_msg += f" Available columns: {', '.join(sorted(all_columns))}."
                error_msg += " Please specify an outcome column manually using the 'outcome_column' parameter."
                
                raise ValueError(error_msg)
            self.auto_selected_outcome = True
    
    def validate_outcome(self):
        """Validate that outcome column exists and is numeric (after numeric columns are identified)"""
        # The outcome column should already be set by auto_select_outcome_column_if_needed()
        if not self.outcome_column:
            raise ValueError("Outcome column was not set during initialization or auto-selection")
        
        if self.outcome_column not in self.numeric_columns:
            # Check if the column exists at all in the dataset
            all_columns = set()
            for row in self.records[:10]:  # Check first 10 rows
                all_columns.update(row.keys())
            
            column_exists = self.outcome_column in all_columns
            
            # Try to provide helpful context about what went wrong
            raw_values = [row.get(self.outcome_column) for row in self.records[:10]]
            sample_preview = ", ".join(str(v) for v in raw_values if v is not None)
            
            # Find similar column names
            similar_cols = self._find_similar_columns(self.outcome_column, self.numeric_columns)
            
            # Build error message with suggestions
            error_msg = f"Outcome column '{self.outcome_column}' could not be converted to numeric."
            
            if not column_exists:
                error_msg += f" This column does not exist in the dataset."
                if similar_cols:
                    error_msg += f" Did you mean: {', '.join(similar_cols)}?"
            else:
                error_msg += f" Sample values from '{self.outcome_column}': [{sample_preview}]"
            
            error_msg += f" Available numeric columns: {', '.join(self.numeric_columns)}."
            
            raise ColumnValidationError(
                error_msg,
                requested_column=self.outcome_column,
                suggestions=similar_cols,
                available_columns=self.numeric_columns,
                column_exists=column_exists
            )

        outcome_values = [
            self._to_float(row.get(self.outcome_column))
            for row in self.records
            if self._to_float(row.get(self.outcome_column)) is not None
        ]
        if self._is_identifier_like(self.outcome_column, outcome_values):
            raise ValueError(
                f"Outcome column '{self.outcome_column}' appears identifier-like and is not suitable for causal analysis"
            )

        if self._std(outcome_values) == 0:
            raise ValueError(
                f"Outcome column '{self.outcome_column}' has no variance and cannot be analyzed"
            )

        if self._looks_derived_outcome():
            self.warnings.append(
                f"Outcome '{self.outcome_column}' appears derived from other numeric columns; interpret causal insights with caution"
            )
        
        # Add warning if outcome was auto-selected
        if self.auto_selected_outcome:
            self.warnings.append(f"Auto-selected outcome column: {self.outcome_column}")
        
        logger.info(f"Outcome column validated: {self.outcome_column}")
    
    def clean_data(self):
        """Basic cleanup stats for records with valid outcome values."""
        try:
            initial_rows = len(self.records)
            valid_rows = [
                row
                for row in self.records
                if self._to_float(row.get(self.outcome_column)) is not None
            ]
            self.records = valid_rows
            na_removed = initial_rows - len(self.records)

            return {
                "na_removed": na_removed,
                "outliers_removed": 0,
                "final_records": len(self.records),
            }
        except Exception as e:
            logger.error(f"Failed to clean data: {str(e)}")
            raise
    
    def calculate_correlations(self):
        """Calculate correlation of each numeric column with outcome"""
        try:
            correlations = {}
            for col in self.numeric_columns:
                if col == self.outcome_column:
                    continue
                pairs = self._paired_values(col, self.outcome_column)
                if len(pairs) < 3:
                    continue
                x_values = [x for x, _ in pairs]
                y_values = [y for _, y in pairs]
                corr = self._pearson(x_values, y_values)
                correlations[col] = {
                    "correlation": float(corr),
                    "p_value": None,
                }

            logger.info(f"Calculated correlations for {len(correlations)} columns")
            return correlations
        except Exception as e:
            logger.error(f"Failed to calculate correlations: {str(e)}")
            raise
    
    def build_model(self):
        """Compute simple model stats for current records."""
        try:
            y_values = [
                self._to_float(row.get(self.outcome_column))
                for row in self.records
                if self._to_float(row.get(self.outcome_column)) is not None
            ]
            y_variance = self._variance(y_values)
            r_squared = 0.0 if y_variance == 0 else None
            return {
                "r_squared": r_squared,
                "n_features": len(self.candidate_driver_columns),
                "feature_names": self.candidate_driver_columns,
            }
        except Exception as e:
            logger.error(f"Failed to build model: {str(e)}")
            raise
    
    def identify_drivers(self, correlations):
        """Identify top drivers from model coefficients"""
        try:
            drivers = []
            min_correlation_threshold = 0.12

            outcome_values = [
                self._to_float(row.get(self.outcome_column))
                for row in self.records
                if self._to_float(row.get(self.outcome_column)) is not None
            ]
            outcome_mean = self._mean(outcome_values)

            for col in self.candidate_driver_columns:

                pairs = self._paired_values(col, self.outcome_column)
                if len(pairs) < 3:
                    continue

                x_values = [x for x, _ in pairs]
                y_values = [y for _, y in pairs]
                coef_original = self._slope(x_values, y_values)
                elasticity = coef_original / outcome_mean if outcome_mean else 0.0
                corr = correlations.get(col, {}).get("correlation", 0)

                if abs(corr) < min_correlation_threshold:
                    self.warnings.append(
                        f"Excluded low-signal driver column: {col} (|corr|={abs(corr):.2f})"
                    )
                    continue

                drivers.append({
                    "column_name": col,
                    "coefficient": float(coef_original),
                    "correlation": corr,
                    "elasticity": float(elasticity),
                    "abs_coefficient": abs(float(coef_original)),
                })

            # Sort by absolute coefficient (impact magnitude)
            drivers = sorted(drivers, key=lambda x: x["abs_coefficient"], reverse=True)

            # Add ranking
            for i, driver in enumerate(drivers, 1):
                driver["rank"] = i
                driver.pop("abs_coefficient")  # Remove helper column

                # Add human-readable description
                direction = "increases" if driver["coefficient"] > 0 else "decreases"
                effect_text = self._format_effect_text(driver["coefficient"])
                driver["description"] = (
                    f"When {driver['column_name']} increases by 1 unit, "
                    f"{self.outcome_column} {direction} by {effect_text} units"
                )

            self.drivers = drivers

            if not self.drivers:
                raise ValueError(
                    "No valid strategic numeric driver columns found for this outcome"
                )

            logger.info(f"Identified {len(drivers)} drivers")

            return drivers
        except Exception as e:
            logger.error(f"Failed to identify drivers: {str(e)}")
            raise
    
    def generate_scenarios(self):
        """Generate what-if scenarios for top drivers"""
        try:
            scenarios = []
            
            # Use top 5 drivers
            top_drivers = self.drivers[:5]

            outcome_values = [
                self._to_float(row.get(self.outcome_column))
                for row in self.records
                if self._to_float(row.get(self.outcome_column)) is not None
            ]
            actual_outcome = self._mean(outcome_values)
            
            for driver in top_drivers:
                driver_col = driver["column_name"]
                coefficient = driver["coefficient"]

                driver_values = [
                    self._to_float(row.get(driver_col))
                    for row in self.records
                    if self._to_float(row.get(driver_col)) is not None
                ]
                current_driver_mean = self._mean(driver_values)
                
                driver_scenarios = {
                    "driver_column": driver_col,
                    "driver_rank": driver["rank"],
                    "current_value": float(current_driver_mean),
                    "scenarios": []
                }
                
                # Generate scenarios: -20%, -10%, +10%, +20%
                for change_pct in [-20, -10, 10, 20]:
                    change_value = (change_pct / 100) * current_driver_mean
                    predicted_outcome = actual_outcome + (change_value * coefficient)
                    impact_pct = ((predicted_outcome - actual_outcome) / actual_outcome * 100) if actual_outcome != 0 else 0
                    
                    driver_scenarios["scenarios"].append({
                        "change_percent": change_pct,
                        "actual_value": float(actual_outcome),
                        "predicted_value": float(predicted_outcome),
                        "impact_percent": float(impact_pct),
                        "impact_value": float(predicted_outcome - actual_outcome)
                    })
                
                scenarios.append(driver_scenarios)
            
            logger.info(f"Generated {len(scenarios)} scenario sets")
            return scenarios
        except Exception as e:
            logger.error(f"Failed to generate scenarios: {str(e)}")
            raise
    
    def generate_recommendations(self):
        """Generate strategic recommendations based on drivers"""
        try:
            recommendations = []
            
            for driver in self.drivers[:5]:
                if driver["coefficient"] > 0:
                    action = f"Focus on Increasing {driver['column_name']}"
                    rationale = f"{driver['column_name']} has the strongest positive impact on {self.outcome_column}"
                else:
                    action = f"Focus on Decreasing {driver['column_name']}"
                    rationale = f"Reducing {driver['column_name']} would improve {self.outcome_column}"
                
                recommendations.append({
                    "rank": driver["rank"],
                    "recommendation": action,
                    "impact": f"{self._format_effect_text(driver['coefficient'])} units per unit change",
                    "rationale": rationale,
                    "column": driver["column_name"]
                })
            
            logger.info(f"Generated {len(recommendations)} recommendations")
            return recommendations
        except Exception as e:
            logger.error(f"Failed to generate recommendations: {str(e)}")
            raise
    
    def generate_summary(self):
        """Generate executive summary"""
        try:
            if not self.drivers:
                return "No drivers identified"
            
            top_driver = self.drivers[0]
            summary = f"WHAT DRIVES {self.outcome_column.upper()}? "
            summary += f"Your {self.outcome_column} is most influenced by {top_driver['column_name']}. "
            summary += f"This factor has a coefficient of {top_driver['coefficient']:.2f}, meaning "
            summary += (
                f"a 1-unit change results in a "
                f"{self._format_effect_text(top_driver['coefficient'])} unit change in {self.outcome_column}. "
            )
            
            positive_drivers = [d for d in self.drivers[:3] if d["coefficient"] > 0]
            negative_drivers = [d for d in self.drivers[:3] if d["coefficient"] < 0]
            
            if positive_drivers:
                positive_names = ", ".join([d["column_name"] for d in positive_drivers])
                summary += f"Positive impacts: {positive_names}. "
            
            if negative_drivers:
                negative_names = ", ".join([d["column_name"] for d in negative_drivers])
                summary += f"Negative impacts: {negative_names}."
            
            return summary
        except Exception as e:
            logger.error(f"Failed to generate summary: {str(e)}")
            raise

    def generate_key_insights(self, scenarios):
        """Generate concise numeric insights for frontend cards/text."""
        insights = []
        if not self.drivers:
            return insights

        for driver in self.drivers[:3]:
            insights.append(
                {
                    "type": "driver_effect",
                    "column": driver["column_name"],
                    "value": round(driver["coefficient"], 4),
                    "text": (
                        f"1 unit change in {driver['column_name']} changes {self.outcome_column} "
                        f"by {self._format_effect_text(driver['coefficient'])} units"
                    ),
                }
            )

        for scenario_set in scenarios[:3]:
            minus_20 = next(
                (s for s in scenario_set["scenarios"] if s["change_percent"] == -20),
                None,
            )
            if minus_20:
                insights.append(
                    {
                        "type": "what_if",
                        "column": scenario_set["driver_column"],
                        "value": round(minus_20["predicted_value"], 2),
                        "text": (
                            f"If {scenario_set['driver_column']} is 20% lower, "
                            f"predicted {self.outcome_column} = {minus_20['predicted_value']:.2f} "
                            f"({minus_20['impact_percent']:+.1f}%)"
                        ),
                    }
                )

        return insights

    def calculate_confidence_score(self):
        """Estimate confidence score for analysis quality (0-100)."""
        if not self.drivers:
            return 0

        correlations = [abs(d.get("correlation", 0)) for d in self.drivers]
        avg_corr = self._mean(correlations)
        coverage = min(len(self.records) / 100.0, 1.0)
        driver_depth = min(len(self.drivers) / 5.0, 1.0)

        score = (avg_corr * 0.6 + coverage * 0.25 + driver_depth * 0.15) * 100
        penalty = min(len(self.warnings) * 7, 20)
        final_score = max(0, min(100, int(round(score - penalty))))
        return final_score

    def build_ui_sections(self, scenarios, recommendations, key_insights, confidence_score):
        """Build response sections that map directly to UI tabs."""
        drivers_ui = []
        for driver in self.drivers:
            drivers_ui.append(
                {
                    "name": driver["column_name"],
                    "impact": round(driver["coefficient"], 2),
                    "direction": "positive" if driver["coefficient"] >= 0 else "negative",
                    "description": driver["description"],
                    "rank": driver["rank"],
                }
            )

        scenarios_ui = []
        for scenario_set in scenarios:
            for scenario in scenario_set.get("scenarios", []):
                if scenario.get("change_percent") == -20:
                    scenarios_ui.append(
                        {
                            "title": f"If {scenario_set['driver_column']} was 20% lower",
                            "driver": scenario_set["driver_column"],
                            "actual": round(scenario["actual_value"], 2),
                            "predicted": round(scenario["predicted_value"], 2),
                            "potential_impact_percent": round(scenario["impact_percent"], 1),
                            "potential_impact_value": round(scenario["impact_value"], 2),
                        }
                    )
                    break

        return {
            "overview": {
                "executive_summary": self.generate_summary(),
                "top_insights": key_insights,
                "confidence_score": confidence_score,
                "warnings": self.warnings,
            },
            "drivers": drivers_ui,
            "scenarios": scenarios_ui,
            "recommendations": recommendations,
        }
    
    def run(self):
        """Execute full analysis pipeline"""
        try:
            logger.info(f"Starting causal analysis for {self.dataset.id} with outcome {self.outcome_column or 'auto-select'}")
            
            # Step 1: Extract and validate data
            self.extract_data()
            self.auto_select_outcome_column_if_needed()  # First: determine which column to exclude from drivers
            self.identify_numeric_columns()  # Now exclude the outcome from driver candidates
            self.validate_outcome()  # Finally: validate the outcome column is numeric
            
            # Step 2: Clean data
            cleaning_stats = self.clean_data()
            
            # Step 3: Build model
            if len(self.records) < 10:
                raise ValueError(f"Not enough data: {len(self.records)} records (minimum: 10)")
            
            correlations = self.calculate_correlations()
            model_stats = self.build_model()
            
            # Step 4: Identify drivers
            self.identify_drivers(correlations)
            
            # Step 5: Generate scenarios and recommendations
            scenarios = self.generate_scenarios()
            recommendations = self.generate_recommendations()
            summary = self.generate_summary()
            key_insights = self.generate_key_insights(scenarios)
            confidence_score = self.calculate_confidence_score()
            if confidence_score < 20:
                raise ValueError(
                    "Insufficient statistical signal for reliable causal insights. "
                    "Select an outcome with stronger variation or upload richer driver columns."
                )
            ui_sections = self.build_ui_sections(
                scenarios=scenarios,
                recommendations=recommendations,
                key_insights=key_insights,
                confidence_score=confidence_score,
            )
            
            # Compile results
            result = {
                "success": True,
                "drivers": self.drivers,
                "scenarios": scenarios,
                "recommendations": recommendations,
                "executive_summary": summary,
                "key_insights": key_insights,
                "warnings": self.warnings,
                "ui_sections": ui_sections,
                "metadata": {
                    "outcome_column": self.outcome_column,
                    "num_drivers": len(self.drivers),
                    "num_records": len(self.records),
                    "confidence_score": confidence_score,
                    "cleaning_stats": cleaning_stats,
                    "model_stats": model_stats
                }
            }
            
            logger.info("Causal analysis completed successfully")
            return result
            
        except Exception as e:
            logger.exception(f"Causal analysis failed: {str(e)}")
            return {
                "success": False,
                "error": str(e),
                "drivers": [],
                "scenarios": [],
                "recommendations": [],
                "executive_summary": "",
                "key_insights": [],
                "warnings": self.warnings,
                "ui_sections": {},
            }
