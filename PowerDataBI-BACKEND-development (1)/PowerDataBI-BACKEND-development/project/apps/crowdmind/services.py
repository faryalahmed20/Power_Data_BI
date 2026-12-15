"""CrowdMind AI analytics built from the selected business dataset.

All predictions are trained from the uploaded dataset. The purchase label is
created from a chronological holdout window; no synthetic labels are used.
"""
import itertools
import re

import numpy as np
import pandas as pd

from .simulation import campaign_result, simulate_campaign


COLUMN_HINTS = {
    "customer": ["customer_id", "customerid", "client_id", "user_id", "customer", "client", "buyer"],
    "date": ["order_date", "purchase_date", "transaction_date", "invoice_date", "created_at", "date"],
    "order": ["order_id", "orderid", "transaction_id", "invoice_no", "invoice", "order_number"],
    "amount": ["total_amount", "order_total", "grand_total", "line_total", "revenue", "sales", "amount", "total"],
    "quantity": ["quantity", "qty", "units"],
    "price": ["unit_price", "selling_price", "price"],
    "product": ["product_id", "product_name", "product", "item", "sku"],
    "status": ["order_status", "payment_status", "status", "transaction_status"],
}

EXCLUDED_ORDER_STATUSES = r"cancel|refund|fail|reject|pending"

FEATURES = [
    "recency_days", "frequency", "monetary", "average_order_value",
    "tenure_days", "unique_products", "orders_per_month",
]


def normalize_column(value):
    return re.sub(r"[^a-z0-9]+", "_", str(value).strip().lower()).strip("_")


def prepare_dataframe(frame):
    if frame is None or frame.empty:
        raise ValueError("The selected dataset has no records.")
    result = frame.copy()
    result.columns = [normalize_column(c) for c in result.columns]
    return result


def detect_columns(frame, overrides=None):
    columns = list(frame.columns)
    overrides = overrides or {}
    detected = {}
    for key, hints in COLUMN_HINTS.items():
        selected = overrides.get(key)
        if selected:
            selected = normalize_column(selected)
            if selected not in columns:
                raise ValueError(
                    "Column mapping for '" + key + "' was not found. Available columns: "
                    + ", ".join(columns)
                )
            detected[key] = selected
            continue
        detected[key] = next((h for h in hints if h in columns), None)
        if detected[key] is None:
            detected[key] = next(
                (column for column in columns if any(h in column for h in hints)),
                None,
            )
    return detected


def build_transactions(frame, columns):
    data = frame.copy()
    if not columns.get("customer"):
        raise ValueError("Customer column was not detected. Select it manually.")
    if not columns.get("date"):
        raise ValueError("Date column was not detected. Select it manually.")
    data["_customer"] = data[columns["customer"]].astype("string").str.strip()
    data["_date"] = pd.to_datetime(data[columns["date"]], errors="coerce", utc=True).dt.tz_convert(None)
    if columns.get("amount"):
        data["_amount"] = pd.to_numeric(data[columns["amount"]], errors="coerce")
    elif columns.get("quantity") and columns.get("price"):
        data["_amount"] = (
            pd.to_numeric(data[columns["quantity"]], errors="coerce")
            * pd.to_numeric(data[columns["price"]], errors="coerce")
        )
    else:
        raise ValueError("Revenue column was not detected. Map amount, or map both quantity and price.")
    if columns.get("order"):
        data["_order"] = data[columns["order"]].astype("string")
    else:
        data["_order"] = data.index.astype(str)
    if columns.get("product"):
        data["_product"] = data[columns["product"]].astype("string")
    else:
        data["_product"] = pd.NA

    if columns.get("status"):
        status = data[columns["status"]].astype("string").str.lower()
        invalid = status.str.contains(EXCLUDED_ORDER_STATUSES, na=False)
        data = data.loc[~invalid].copy()

    data = data.dropna(subset=["_customer", "_date", "_amount"])
    data = data[(data["_customer"] != "") & (data["_amount"] > 0)].copy()
    if data.empty:
        raise ValueError("No valid transactions found after cleaning customer, date and revenue fields.")
    return data.sort_values("_date")


def historical_order_value(frame, columns):
    """Calculate historical AOV only when revenue can be assigned to actual orders."""
    order = columns.get("order")
    amount = columns.get("amount")
    quantity = columns.get("quantity")
    price = columns.get("price")
    missing = []
    if not order:
        missing.append("order ID")
    if not amount and not (quantity and price):
        missing.append("order total or line revenue (or both quantity and unit price)")
    if missing:
        return None, "Historical AOV needs " + " and ".join(missing) + "."

    data = frame
    if columns.get("status"):
        statuses = data[columns["status"]].astype("string").str.lower()
        data = data.loc[~statuses.str.contains(EXCLUDED_ORDER_STATUSES, na=False)]
    order_ids = data[order].astype("string").str.strip()
    if order_ids.isna().any() or order_ids.eq("").any():
        return None, "Historical AOV needs a nonblank order ID for every eligible row."

    if amount:
        values = pd.to_numeric(data[amount], errors="coerce")
    else:
        values = pd.to_numeric(data[quantity], errors="coerce") * pd.to_numeric(data[price], errors="coerce")
    if not np.isfinite(values).all() or values.isna().any() or (values < 0).any():
        return None, "Historical AOV needs a valid nonnegative revenue amount for every eligible row."

    if order_ids.duplicated().any():
        by_order = values.groupby(order_ids)
        if amount is None or re.fullmatch(r"(?:line_total|line_amount|line_revenue)(?:_[a-z]{3})?", amount):
            values = by_order.sum()
        elif re.fullmatch(r"(?:order_total|grand_total)(?:_[a-z]{3})?", amount) and (by_order.nunique() == 1).all():
            values = by_order.first()
        else:
            return None, (
                "Historical AOV needs consistent order totals or explicitly identified line amounts "
                "when order IDs repeat."
            )
    average = float(values.mean())
    if not np.isfinite(average) or average <= 0:
        return None, "Historical AOV needs eligible orders with positive average revenue."
    return average, None


def customer_rfm(transactions):
    snapshot = transactions["_date"].max() + pd.Timedelta(days=1)
    grouped = transactions.groupby("_customer", dropna=True)
    rfm = grouped.agg(
        last_order=("_date", "max"),
        first_order=("_date", "min"),
        frequency=("_order", "nunique"),
        monetary=("_amount", "sum"),
        average_order_value=("_amount", "mean"),
        unique_products=("_product", "nunique"),
    )
    rfm["recency_days"] = (snapshot - rfm["last_order"]).dt.days.clip(lower=0)
    rfm["tenure_days"] = (snapshot - rfm["first_order"]).dt.days.clip(lower=1)
    rfm["orders_per_month"] = rfm["frequency"] / (rfm["tenure_days"] / 30.4375).clip(lower=1 / 30.4375)
    rfm["unique_products"] = rfm["unique_products"].fillna(0)
    return rfm, snapshot


def _json_number(value):
    if pd.isna(value) or not np.isfinite(float(value)):
        return 0.0
    return round(float(value), 4)


def train_purchase_models(transactions, horizon_days=30):
    """Predict whether a previously active customer returns in the next N days."""
    from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
    from sklearn.model_selection import train_test_split
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.calibration import CalibratedClassifierCV

    horizon_days = max(1, min(365, int(horizon_days)))
    max_date = transactions["_date"].max()
    cutoff = max_date - pd.Timedelta(days=horizon_days)
    history = transactions[transactions["_date"] <= cutoff].copy()
    future = transactions[(transactions["_date"] > cutoff) & (transactions["_date"] <= max_date)]
    if history.empty or future.empty:
        raise ValueError(
            "Purchase prediction needs historical transactions plus a later observation window. "
            "Choose a shorter prediction period or upload a dataset with a longer date range."
        )

    hist_group = history.groupby("_customer")
    profile = hist_group.agg(
        last_order=("_date", "max"),
        first_order=("_date", "min"),
        frequency=("_order", "nunique"),
        monetary=("_amount", "sum"),
        average_order_value=("_amount", "mean"),
        unique_products=("_product", "nunique"),
    )
    profile["recency_days"] = (cutoff - profile["last_order"]).dt.days.clip(lower=0)
    profile["tenure_days"] = (cutoff - profile["first_order"]).dt.days.clip(lower=1)
    profile["orders_per_month"] = profile["frequency"] / (profile["tenure_days"] / 30.4375).clip(lower=1 / 30.4375)
    profile["unique_products"] = profile["unique_products"].fillna(0)
    future_customers = set(future["_customer"].astype(str))
    profile["will_purchase"] = profile.index.astype(str).isin(future_customers).astype(int)
    profile = profile.replace([np.inf, -np.inf], np.nan).dropna(subset=FEATURES)

    class_counts = profile["will_purchase"].value_counts()
    if len(profile) < 30 or len(class_counts) < 2 or class_counts.min() < 4:
        raise ValueError(
            "Not enough customer history to train a reliable purchase model. "
            "At least 30 historical customers and examples from both purchase classes are required."
        )

    X = profile[FEATURES].astype(float)
    y = profile["will_purchase"].astype(int)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y
    )

    candidates = {
        "Random Forest": RandomForestClassifier(
            n_estimators=300, max_depth=None, min_samples_leaf=2,
            class_weight="balanced", random_state=42, n_jobs=-1,
        ),
        "Gradient Boosting": GradientBoostingClassifier(
            n_estimators=120, learning_rate=0.05, max_depth=2, random_state=42,
        ),
        "Logistic Regression": Pipeline([
            ("scale", StandardScaler()),
            ("model", LogisticRegression(max_iter=2000, class_weight="balanced")),
        ]),
    }

    scores = []
    fitted = {}
    for name, estimator in candidates.items():
        estimator.fit(X_train, y_train)
        probabilities = estimator.predict_proba(X_test)[:, 1]
        predicted = (probabilities >= 0.5).astype(int)
        try:
            auc = roc_auc_score(y_test, probabilities)
        except ValueError:
            auc = 0.0
        scores.append({
            "model": name,
            "accuracy": _json_number(accuracy_score(y_test, predicted)),
            "precision": _json_number(precision_score(y_test, predicted, zero_division=0)),
            "recall": _json_number(recall_score(y_test, predicted, zero_division=0)),
            "f1_score": _json_number(f1_score(y_test, predicted, zero_division=0)),
            "roc_auc": _json_number(auc),
        })
        fitted[name] = estimator

    best = max(scores, key=lambda item: (item["f1_score"], item["roc_auc"]))
    selected_model = fitted[best["model"]]
    # Calibrate the selected model on training data only, never on the holdout test set.
    if min(y_train.value_counts()) >= 3:
        calibrated = CalibratedClassifierCV(estimator=selected_model, method="sigmoid", cv=3)
        calibrated.fit(X_train, y_train)
        selected_model = calibrated
    else:
        selected_model.fit(X_train, y_train)

    all_probabilities = selected_model.predict_proba(X)[:, 1]
    predictions = []
    for customer, row, probability in zip(profile.index.astype(str), profile.itertuples(), all_probabilities):
        predictions.append({
            "customer": customer,
            "purchase_probability_pct": round(float(probability) * 100, 1),
            "prediction": "Likely to purchase" if probability >= 0.5 else "Unlikely to purchase",
            "recency_days": int(row.recency_days),
            "frequency": int(row.frequency),
            "monetary": round(float(row.monetary), 2),
        })
    predictions.sort(key=lambda item: item["purchase_probability_pct"], reverse=True)

    return {
        "horizon_days": horizon_days,
        "training_customers": int(len(profile)),
        "positive_class_pct": round(float(y.mean() * 100), 1),
        "selected_model": best["model"],
        "models": scores,
        "predictions": predictions[:100],
        "evaluation_note": "Metrics are measured on a stratified holdout set. The future-purchase label is derived from the selected dataset's chronological observation window.",
    }


def segment_customers(transactions, clusters=4):
    from sklearn.cluster import KMeans
    from sklearn.preprocessing import StandardScaler
    from sklearn.metrics import silhouette_score

    clusters = max(2, min(5, int(clusters)))
    rfm, snapshot = customer_rfm(transactions)
    if len(rfm) < clusters * 5:
        raise ValueError(f"Customer segmentation needs at least {clusters * 5} distinct customers; found {len(rfm)}.")
    matrix = np.log1p(rfm[["recency_days", "frequency", "monetary"]].clip(lower=0))
    scaled = StandardScaler().fit_transform(matrix)
    model = KMeans(n_clusters=clusters, n_init=15, random_state=42)
    rfm["cluster_id"] = model.fit_predict(scaled)
    silhouette = silhouette_score(scaled, rfm["cluster_id"], sample_size=min(5000, len(rfm)), random_state=42)
    means = rfm.groupby("cluster_id")[["recency_days", "frequency", "monetary"]].mean()
    score = means["frequency"].rank() + means["monetary"].rank() - means["recency_days"].rank()
    ordered = score.sort_values(ascending=False).index.tolist()
    labels = ["Champions", "Loyal Customers", "Potential Loyalists", "At Risk", "Lost Customers"]
    mapping = {cluster_id: labels[index] for index, cluster_id in enumerate(ordered)}
    rfm["segment"] = rfm["cluster_id"].map(mapping)
    summaries = (
        rfm.groupby("segment")
        .agg(
            customers=("frequency", "size"),
            avg_recency_days=("recency_days", "mean"),
            avg_orders=("frequency", "mean"),
            avg_spend=("monetary", "mean"),
            revenue=("monetary", "sum"),
        )
        .reset_index()
    )
    total_revenue = max(float(summaries["revenue"].sum()), 0.000001)
    summaries["customer_share_pct"] = summaries["customers"] / len(rfm) * 100
    summaries["revenue_share_pct"] = summaries["revenue"] / total_revenue * 100
    summaries = summaries.round(2).sort_values("revenue", ascending=False)
    return {
        "segments": summaries.to_dict("records"),
        "meta": {
            "customers": int(len(rfm)),
            "clusters": clusters,
            "silhouette_score": round(float(silhouette), 3),
            "snapshot_date": snapshot.strftime("%Y-%m-%d"),
            "total_revenue": round(float(rfm["monetary"].sum()), 2),
        },
    }


def generate_synthetic_customers(transactions, count=10, clusters=4):
    """Create explicitly synthetic profiles by bootstrapping and perturbing RFM statistics."""
    count = max(1, min(100, int(count)))
    rfm, _ = customer_rfm(transactions)
    if len(rfm) < 5:
        raise ValueError("At least five real customers are required to create synthetic profiles.")
    rng = np.random.default_rng(42)
    sample = rfm.sample(n=count, replace=True, random_state=42).reset_index(drop=True)
    generated = []
    for index, row in sample.iterrows():
        profile = {}
        for field in ["recency_days", "frequency", "monetary", "average_order_value", "tenure_days", "unique_products"]:
            value = max(float(row[field]), 0)
            noise = rng.normal(1.0, 0.12)
            profile[field] = round(max(0, value * noise), 2)
        profile["synthetic_customer_id"] = f"SYN-{index + 1:04d}"
        profile["record_type"] = "synthetic"
        generated.append(profile)
    return {
        "notice": "These are simulated profiles derived from aggregate patterns. They are not real customers and must not be treated as actual customer records.",
        "count": len(generated),
        "customers": generated,
    }


def optimize_campaign(budget=100000, channel_roas=None):
    """Calculate campaign results from the exact platform budgets chosen by the user."""
    budget = max(0.0, min(float(budget), 1_000_000_000.0))
    channel_roas = channel_roas or {}
    channels = []
    for name, config in channel_roas.items():
        if isinstance(config, (int, float)):
            roas, spend = float(config), 0.0
        else:
            roas = float(config.get("roas", 0))
            spend = float(config.get("budget", 0))
        if roas > 0:
            if spend < 0:
                raise ValueError("Platform budgets cannot be negative.")
            channels.append({
                "channel": str(name),
                "roas": roas,
                "budget": spend,
            })

    if not channels:
        return {
            "status": "needs_inputs",
            "message": "Select at least one advertising platform and enter its expected ROAS.",
            "budget": round(budget, 2),
            "allocations": [],
        }

    allocated_total = sum(item["budget"] for item in channels)
    if abs(allocated_total - budget) > 0.01:
        raise ValueError(
            "Selected platform budgets must add up to the total campaign budget. "
            f"Allocated: {allocated_total:.2f}; total: {budget:.2f}."
        )

    allocations = []
    for channel in channels:
        spend = channel["budget"]
        allocations.append({
            "channel": channel["channel"],
            "allocation_pct": round((spend / budget * 100) if budget else 0, 1),
            "budget": round(spend, 2),
            "assumed_roas": round(channel["roas"], 2),
            "estimated_revenue": round(spend * channel["roas"], 2),
        })

    estimated_revenue = sum(item["estimated_revenue"] for item in allocations)
    return {
        "status": "optimized",
        "budget": round(budget, 2),
        "allocated_budget": round(allocated_total, 2),
        "estimated_revenue": round(estimated_revenue, 2),
        "estimated_return_after_ad_spend": round(estimated_revenue - budget, 2),
        "assumption": "Platform selection, spend and expected ROAS are supplied by the user. Revenue estimates are projections, not actual sales.",
        "allocations": allocations,
    }


def compare_channel_roas(budget=100000, channel_roas=None):
    """Calculate projected revenue using the exact budget entered for each selected platform."""
    budget = max(0.0, min(float(budget), 1_000_000_000.0))
    rows = []
    for name, config in (channel_roas or {}).items():
        if isinstance(config, (int, float)):
            roas, spend = float(config), 0.0
        else:
            roas = float(config.get("roas", 0))
            spend = float(config.get("budget", 0))
        if roas > 0:
            rows.append({
                "channel": str(name),
                "assumed_roas": round(roas, 2),
                "reference_budget": round(spend, 2),
                "estimated_revenue_at_equal_split": round(spend * roas, 2),
            })
    return rows

def analyze_dataset(frame, overrides=None, horizon_days=30, clusters=4, synthetic_count=10, budget=100000, channel_roas=None, virtual_customer_count=None):
    frame = prepare_dataframe(frame)
    columns = detect_columns(frame, overrides)
    transactions = build_transactions(frame, columns)
    rfm, snapshot = customer_rfm(transactions)

    overview = {
        "transactions": int(len(transactions)),
        "customers": int(transactions["_customer"].nunique()),
        "revenue": round(float(transactions["_amount"].sum()), 2),
        "average_order_value": round(float(transactions["_amount"].mean()), 2),
        "date_start": transactions["_date"].min().strftime("%Y-%m-%d"),
        "date_end": transactions["_date"].max().strftime("%Y-%m-%d"),
        "currency_note": "Currency follows the units in the uploaded dataset.",
    }

    insights = []
    if len(rfm):
        insights.append(f"{len(rfm):,} distinct customers were identified in the selected dataset.")
        top_share = float(rfm["monetary"].nlargest(max(1, int(len(rfm) * 0.2))).sum() / max(rfm["monetary"].sum(), 0.000001) * 100)
        insights.append(f"The top 20% of customers contribute approximately {top_share:.1f}% of recorded customer revenue.")
        at_risk = int((rfm["recency_days"] > max(30, int(rfm["recency_days"].median() * 2))).sum())
        insights.append(f"{at_risk:,} customers have recency above the dataset-based at-risk threshold.")

    result = {
        "overview": overview,
        "columns_used": columns,
        "insights": insights,
        "prediction": None,
        "prediction_error": None,
        "segmentation": None,
        "segmentation_error": None,
        "synthetic_customers": None,
        "synthetic_error": None,
        "campaign_optimization": optimize_campaign(budget, channel_roas),
        "channel_roas_comparison": compare_channel_roas(budget, channel_roas),
    }
    if virtual_customer_count is not None:
        campaign = result["campaign_optimization"]
        aov, aov_error = historical_order_value(frame, columns)
        simulation = simulate_campaign(horizon_days, virtual_customer_count, campaign, aov)
        result["campaign_simulation"] = simulation
        if campaign["status"] == "optimized":
            purchases = simulation["days"][-1]["counts"][4] if simulation else None
            campaign.update(campaign_result(purchases, aov, campaign["allocated_budget"]))
            campaign["aov_error"] = aov_error

    try:
        result["prediction"] = train_purchase_models(transactions, horizon_days)
    except Exception as exc:
        result["prediction_error"] = str(exc)
    try:
        result["segmentation"] = segment_customers(transactions, clusters)
    except Exception as exc:
        result["segmentation_error"] = str(exc)
    if virtual_customer_count is None:
        try:
            result["synthetic_customers"] = generate_synthetic_customers(transactions, synthetic_count, clusters)
        except Exception as exc:
            result["synthetic_error"] = str(exc)
    return result
