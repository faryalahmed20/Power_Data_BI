import { useState } from "react";

// ---- API helper -----------------------------------------------------------
const BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/").replace(/\/?$/, "/");

// Finds the JWT access token your app already stored (3 dot-separated parts).
// If your login saves it somewhere else, search "Authorization" in src and copy that logic here.
function getToken() {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of Object.keys(store)) {
      const v = store.getItem(key);
      if (/access|token/i.test(key) && v && v.split(".").length === 3) return v;
    }
  }
  return null;
}

async function callApi(businessId, path, params) {
  const qs = new URLSearchParams(params).toString();
  const token = getToken();
  const res = await fetch(`${BASE}business/${businessId}/ecommerce/${path}/?${qs}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || json.detail || `Request failed (${res.status})`);
  }
  return json.data;
}

// ---- small UI helpers -----------------------------------------------------
const COLORS = ["#2d2a7a", "#0ea5e9", "#f59e0b", "#ef4444", "#10b981"];
const card = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 16, marginTop: 16 };
const input = { padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8, width: 110 };
const btn = (active) => ({
  padding: "8px 16px", borderRadius: 8, border: "1px solid #2d2a7a", cursor: "pointer",
  background: active ? "#2d2a7a" : "#fff", color: active ? "#fff" : "#2d2a7a",
});
const money = (n) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });

function Stat({ label, value }) {
  return (
    <div style={{ ...card, marginTop: 0, flex: 1, minWidth: 150 }}>
      <div style={{ color: "#6b7280", fontSize: 13 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

// ---- RFM view -------------------------------------------------------------
function Segments({ data }) {
  const { segments, top_customers: top, meta } = data;
  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
        <Stat label="Customers" value={meta.customers} />
        <Stat label="Total revenue" value={money(meta.total_revenue)} />
        <Stat label="Segments (k)" value={meta.k} />
        <Stat label="Silhouette score" value={meta.silhouette_score} />
      </div>

      <div style={card}>
        <b>Revenue share by segment</b>
        {segments.map((s, i) => (
          <div key={s.segment} style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
              <span>{s.segment} ({s.customers} customers, {s.customer_pct}%)</span>
              <span>{s.revenue_pct}% of revenue</span>
            </div>
            <div style={{ background: "#f3f4f6", borderRadius: 6, height: 12 }}>
              <div style={{ width: `${s.revenue_pct}%`, height: 12, borderRadius: 6, background: COLORS[i % COLORS.length] }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ ...card, overflowX: "auto" }}>
        <b>Segment profile</b>
        <table style={{ width: "100%", marginTop: 8, borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "#6b7280" }}>
              <th>Segment</th><th>Customers</th><th>Avg days since last order</th><th>Avg orders</th><th>Avg spend</th>
            </tr>
          </thead>
          <tbody>
            {segments.map((s) => (
              <tr key={s.segment} style={{ borderTop: "1px solid #f3f4f6" }}>
                <td>{s.segment}</td><td>{s.customers}</td><td>{s.avg_recency_days}</td>
                <td>{s.avg_orders}</td><td>{money(s.avg_spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ ...card, overflowX: "auto" }}>
        <b>Top 20 customers</b>
        <table style={{ width: "100%", marginTop: 8, borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "#6b7280" }}>
              <th>Customer</th><th>Segment</th><th>Recency (days)</th><th>Orders</th><th>Spend</th>
            </tr>
          </thead>
          <tbody>
            {top.map((c) => (
              <tr key={c.customer} style={{ borderTop: "1px solid #f3f4f6" }}>
                <td>{c.customer}</td><td>{c.segment}</td><td>{c.recency}</td><td>{c.frequency}</td><td>{money(c.monetary)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---- Forecast view --------------------------------------------------------
function ForecastChart({ history, forecast }) {
  const W = 760, H = 280, P = 40;
  const all = [...history, ...forecast];
  const max = Math.max(...all.map((p) => p.upper ?? p.value), 1);
  const x = (i) => P + (i / (all.length - 1 || 1)) * (W - 2 * P);
  const y = (v) => H - P - (v / max) * (H - 2 * P);
  const off = history.length - 1;
  const path = (pts, o) => pts.map((p, i) => `${i ? "L" : "M"}${x(i + o)},${y(p.value)}`).join(" ");
  const link = [history[history.length - 1], ...forecast];
  const band =
    forecast.map((p, i) => `${i ? "L" : "M"}${x(off + 1 + i)},${y(p.upper)}`).join(" ") + " " +
    [...forecast].reverse().map((p, i) => `L${x(off + forecast.length - i)},${y(p.lower)}`).join(" ") + " Z";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="#d1d5db" />
      <line x1={P} y1={P} x2={P} y2={H - P} stroke="#d1d5db" />
      <text x={P - 6} y={P + 4} fontSize="11" textAnchor="end" fill="#6b7280">{money(max)}</text>
      <text x={P - 6} y={H - P + 4} fontSize="11" textAnchor="end" fill="#6b7280">0</text>
      <text x={P} y={H - 14} fontSize="11" fill="#6b7280">{all[0].date}</text>
      <text x={W - P} y={H - 14} fontSize="11" textAnchor="end" fill="#6b7280">{all[all.length - 1].date}</text>
      <path d={band} fill="#f59e0b" opacity="0.18" />
      <path d={path(history, 0)} fill="none" stroke="#2d2a7a" strokeWidth="2" />
      <path d={path(link, off)} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 4" />
    </svg>
  );
}

function Forecast({ data }) {
  const { history, forecast, metrics, summary } = data;
  const g = summary.last_period_growth_pct;
  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
        <Stat label="Total revenue" value={money(summary.total_revenue)} />
        <Stat label="Avg per period" value={money(summary.avg_per_period)} />
        <Stat label="Last period growth" value={g == null ? "-" : `${g}%`} />
        <Stat label="Forecast total" value={money(summary.forecast_total)} />
      </div>
      <div style={card}>
        <b>Revenue: history (solid) and forecast (dashed, shaded = range)</b>
        <ForecastChart history={history} forecast={forecast} />
      </div>
      <div style={card}>
        <b>Model accuracy (tested on the last {metrics.holdout_periods} periods)</b>
        <div style={{ marginTop: 6, fontSize: 14 }}>
          Model error (MAE): {money(metrics.model_mae)} &nbsp;|&nbsp; Simple baseline error: {money(metrics.naive_mae)}
          &nbsp;|&nbsp; MAPE: {metrics.model_mape_pct == null ? "-" : `${metrics.model_mape_pct}%`}
        </div>
      </div>
    </>
  );
}

// ---- Page -----------------------------------------------------------------
export default function EcommercePage() {
  const [businessId, setBusinessId] = useState("1");
  const [datasetId, setDatasetId] = useState("");
  const [tab, setTab] = useState("rfm");
  const [freq, setFreq] = useState("W");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = async (which = tab) => {
    setTab(which);
    setLoading(true);
    setError("");
    setData(null);
    try {
      const params = { dataset_id: datasetId };
      if (which === "forecast") params.freq = freq;
      setData(await callApi(businessId, which, params));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <h2 style={{ fontSize: 24, fontWeight: 700 }}>E-commerce Analytics</h2>
      <p style={{ color: "#6b7280" }}>
        Upload orders data (customer, order date, amount or quantity x price) as a dataset, then analyse it here.
      </p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <input style={input} placeholder="Business ID" value={businessId} onChange={(e) => setBusinessId(e.target.value)} />
        <input style={input} placeholder="Dataset ID" value={datasetId} onChange={(e) => setDatasetId(e.target.value)} />
        <select style={input} value={freq} onChange={(e) => setFreq(e.target.value)}>
          <option value="D">Daily</option>
          <option value="W">Weekly</option>
          <option value="M">Monthly</option>
        </select>
        <button style={btn(tab === "rfm")} disabled={!datasetId || loading} onClick={() => run("rfm")}>
          Customer segments
        </button>
        <button style={btn(tab === "forecast")} disabled={!datasetId || loading} onClick={() => run("forecast")}>
          Sales forecast
        </button>
      </div>

      {loading && <p style={{ marginTop: 16 }}>Analysing...</p>}
      {error && <p style={{ marginTop: 16, color: "#b91c1c" }}>{error}</p>}
      {data && tab === "rfm" && <Segments data={data} />}
      {data && tab === "forecast" && <Forecast data={data} />}
    </div>
  );
}
