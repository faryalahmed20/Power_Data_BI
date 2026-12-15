"""E-commerce analytics: RFM customer segmentation and sales forecasting."""
import re
import warnings

import numpy as np
import pandas as pd

# Column-name hints (names are normalised: lowercase, underscores)
HINTS = {
    "customer": ["customer_id", "customerid", "customer", "user_id", "client_id", "email", "buyer"],
    "date": ["order_date", "invoice_date", "invoicedate", "purchase_date", "created_at", "date"],
    "order": ["order_id", "orderid", "invoice_no", "invoiceno", "invoice", "transaction_id"],
    "amount": ["total_amount", "order_total", "line_total", "total_price", "revenue", "sales", "amount", "total"],
    "qty": ["quantity", "qty", "units"],
    "price": ["unit_price", "unitprice", "price"],
}

SEGMENT_NAMES = {
    2: ["Valuable", "Low Value"],
    3: ["Champions", "Regular", "At Risk"],
    4: ["Champions", "Loyal", "At Risk", "Lost"],
    5: ["Champions", "Loyal", "Potential", "At Risk", "Lost"],
}


def norm(name):
    return re.sub(r"[^a-z0-9]+", "_", str(name).strip().lower()).strip("_")


def prepare(df):
    df = df.copy()
    df.columns = [norm(c) for c in df.columns]
    return df


def _pick(cols, hints):
    for h in hints:
        if h in cols:
            return h
    for h in hints:
        for c in cols:
            if h in c:
                return c
    return None


def detect_columns(df, overrides=None):
    """Guess which column is customer / date / order / amount. Overrides win."""
    cols = list(df.columns)
    found = {}
    for key, hints in HINTS.items():
        override = (overrides or {}).get(key)
        if override:
            override = norm(override)
            if override not in cols:
                raise ValueError(f"Column '{override}' not found. Available: {cols}")
            found[key] = override
        else:
            found[key] = _pick(cols, hints)
    return found


def _with_amount(df, found):
    df = df.copy()
    if found["amount"]:
        df["_amount"] = pd.to_numeric(df[found["amount"]], errors="coerce")
    elif found["qty"] and found["price"]:
        df["_amount"] = pd.to_numeric(df[found["qty"]], errors="coerce") * pd.to_numeric(
            df[found["price"]], errors="coerce"
        )
    else:
        raise ValueError(
            "Could not find an amount column (or quantity + unit price). "
            "Pass amount_col=<column name>."
        )
    return df


def _require(found, *keys):
    for k in keys:
        if not found.get(k):
            raise ValueError(f"Could not find the {k} column. Pass {k}_col=<column name>.")


# ---------------------------------------------------------------- RFM
def rfm_segments(df, found, k=4):
    from sklearn.cluster import KMeans
    from sklearn.metrics import silhouette_score
    from sklearn.preprocessing import StandardScaler

    _require(found, "customer", "date")
    d = _with_amount(df, found)
    d["_date"] = pd.to_datetime(d[found["date"]], errors="coerce")
    d = d.dropna(subset=[found["customer"], "_date", "_amount"])
    d = d[d["_amount"] > 0]
    if d.empty:
        raise ValueError("No valid rows after cleaning (need customer, date and positive amount).")

    snapshot = d["_date"].max() + pd.Timedelta(days=1)
    g = d.groupby(found["customer"])
    frequency = g[found["order"]].nunique() if found["order"] else g["_date"].count()
    rfm = pd.DataFrame(
        {
            "recency": (snapshot - g["_date"].max()).dt.days,
            "frequency": frequency,
            "monetary": g["_amount"].sum(),
        }
    )
    if len(rfm) < k * 5:
        raise ValueError(f"Only {len(rfm)} customers found; need at least {k * 5} for {k} segments.")

    X = StandardScaler().fit_transform(np.log1p(rfm[["recency", "frequency", "monetary"]]))
    km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
    rfm["cluster"] = km.labels_
    sil = float(
        silhouette_score(X, km.labels_, sample_size=min(5000, len(X)), random_state=42)
    )

    prof = rfm.groupby("cluster")[["recency", "frequency", "monetary"]].mean()
    score = prof["frequency"].rank() + prof["monetary"].rank() - prof["recency"].rank()
    ranked = score.sort_values(ascending=False).index.tolist()
    names = SEGMENT_NAMES[k]
    rfm["segment"] = rfm["cluster"].map({c: names[i] for i, c in enumerate(ranked)})

    total = float(rfm["monetary"].sum())
    seg = (
        rfm.groupby("segment")
        .agg(
            customers=("monetary", "size"),
            avg_recency_days=("recency", "mean"),
            avg_orders=("frequency", "mean"),
            avg_spend=("monetary", "mean"),
            revenue=("monetary", "sum"),
        )
        .reindex(names)
        .reset_index()
    )
    seg["customer_pct"] = seg["customers"] / len(rfm) * 100
    seg["revenue_pct"] = seg["revenue"] / total * 100
    seg = seg.round(2)

    top = (
        rfm.sort_values("monetary", ascending=False)
        .head(20)
        .reset_index()
        .rename(columns={found["customer"]: "customer"})[["customer", "segment", "recency", "frequency", "monetary"]]
    )
    top["customer"] = top["customer"].astype(str).str.replace(r"\.0$", "", regex=True)
    top["monetary"] = top["monetary"].round(2)

    return {
        "segments": seg.to_dict("records"),
        "top_customers": top.to_dict("records"),
        "meta": {
            "customers": int(len(rfm)),
            "total_revenue": round(total, 2),
            "snapshot_date": snapshot.strftime("%Y-%m-%d"),
            "k": k,
            "silhouette_score": round(sil, 3),
        },
    }


# ----------------------------------------------------------- Forecast
def _fit_hw(y, season):
    from statsmodels.tsa.holtwinters import ExponentialSmoothing

    seasonal = "add" if season and len(y) >= 2 * season else None
    return ExponentialSmoothing(
        y,
        trend="add",
        damped_trend=True,
        seasonal=seasonal,
        seasonal_periods=season if seasonal else None,
        initialization_method="estimated",
    ).fit()


def sales_forecast(df, found, freq="W", horizon=8):
    _require(found, "date")
    d = _with_amount(df, found)
    d["_date"] = pd.to_datetime(d[found["date"]], errors="coerce")
    d = d.dropna(subset=["_date", "_amount"])
    d = d[d["_amount"] > 0]
    if d.empty:
        raise ValueError("No valid rows after cleaning (need date and positive amount).")

    rule = {"D": "D", "W": "W", "M": "MS"}[freq]
    s = d.set_index("_date")["_amount"].resample(rule).sum()

    # drop an incomplete last period so it does not look like a sales drop
    last = d["_date"].max().normalize()
    if freq == "W":
        complete = last >= s.index[-1]
    elif freq == "M":
        complete = last >= s.index[-1] + pd.offsets.MonthEnd(0)
    else:
        complete = True
    if not complete and len(s) > 1:
        s = s.iloc[:-1]
    if len(s) < 8:
        raise ValueError(
            f"Only {len(s)} {freq} periods of data; need at least 8. Try freq=D or upload more history."
        )

    season = {"D": 7, "W": None, "M": 12}[freq]
    hold = max(2, min(horizon, len(s) // 4))
    train, test = s.iloc[:-hold], s.iloc[-hold:]

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        pred = _fit_hw(train, season).forecast(hold)
        final = _fit_hw(s, season)
        fc = final.forecast(horizon)
        resid_std = float(np.std(final.resid))

    nz = test.values != 0
    mape = float(np.mean(np.abs((test.values[nz] - pred.values[nz]) / test.values[nz])) * 100) if nz.any() else None
    naive = np.full(hold, train.iloc[-1])
    metrics = {
        "holdout_periods": int(hold),
        "model_mae": round(float(np.mean(np.abs(test.values - pred.values))), 2),
        "naive_mae": round(float(np.mean(np.abs(test.values - naive))), 2),
        "model_mape_pct": None if mape is None else round(mape, 1),
    }

    fc = fc.clip(lower=0)
    band = 1.96 * resid_std
    iso = lambda i: i.strftime("%Y-%m-%d")
    history = [{"date": iso(i), "value": round(float(v), 2)} for i, v in s.items()]
    forecast = [
        {
            "date": iso(i),
            "value": round(float(v), 2),
            "lower": round(max(float(v) - band, 0), 2),
            "upper": round(float(v) + band, 2),
        }
        for i, v in fc.items()
    ]
    growth = None
    if len(s) >= 2 and s.iloc[-2] > 0:
        growth = round(float((s.iloc[-1] - s.iloc[-2]) / s.iloc[-2] * 100), 1)

    return {
        "history": history,
        "forecast": forecast,
        "metrics": metrics,
        "summary": {
            "frequency": freq,
            "total_revenue": round(float(s.sum()), 2),
            "avg_per_period": round(float(s.mean()), 2),
            "last_period_growth_pct": growth,
            "forecast_total": round(float(fc.sum()), 2),
        },
    }
