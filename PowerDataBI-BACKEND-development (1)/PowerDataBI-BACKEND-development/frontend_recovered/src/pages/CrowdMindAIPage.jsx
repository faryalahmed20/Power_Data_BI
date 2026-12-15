import { useContext, useEffect, useState } from "react";
import { BrainCircuit, Play, RefreshCw, Sparkles } from "lucide-react";
import { BusinessContext } from "./MainHome";
import { getAllDatasets, getDatasetColumns } from "../services/datasetService";
import apiClient from "../utils/apiClient";
import CampaignSimulation from "./CampaignSimulation";
import CampaignComparison from "./CampaignComparison";
import { useAuth } from "../context/AuthContext";

const FIELDS = {
  customer: "Customer identifier",
  date: "Transaction date",
  amount: "Revenue / amount",
  order: "Order identifier",
  product: "Product",
  status: "Order status",
  quantity: "Quantity",
  price: "Unit price",
};
const CHANNELS = [
  "Meta Ads (Facebook & Instagram)",
  "TikTok Ads",
  "Google Ads",
  "YouTube Ads",
  "LinkedIn Ads",
  "Pinterest Ads",
  "Snapchat Ads",
  "X (Twitter) Ads",
  "Reddit Ads",
  "Amazon Ads",
  "Microsoft / Bing Ads",
];
const money = (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const estimate = (value) => Number.isFinite(value) ? money(value) : "Unavailable";
const percent = (v) => Number(v || 0).toFixed(1) + "%";

function Metric({ label, value, note }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <p className="text-sm text-slate-500">{label}</p>
    <p className="mt-3 break-words text-2xl font-bold text-slate-900">{value}</p>
    {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
  </div>;
}
function Panel({ title, description, children }) {
  return <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
    <div className="mb-5"><h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div>
    {children}
  </section>;
}

export default function CrowdMindAIPage() {
  const { currentBusiness } = useContext(BusinessContext);
  const { user } = useAuth();
  const businessId = currentBusiness?.id;
  const accountId = user?.id ?? user?.username;
  const campaignStorageKey = accountId != null && businessId != null
    ? "crowdmind.campaigns." + JSON.stringify([accountId, businessId])
    : null;
  const [datasets, setDatasets] = useState([]);
  const [datasetId, setDatasetId] = useState("");
  const [columns, setColumns] = useState([]);
  const [columnMap, setColumnMap] = useState({});
  const [horizon, setHorizon] = useState("30");
  const [customHorizon, setCustomHorizon] = useState(45);
  const [clusters, setClusters] = useState(4);
  const [virtualCustomerCount, setVirtualCustomerCount] = useState(500);
  const [budget, setBudget] = useState(100000);
  const [selectedChannels, setSelectedChannels] = useState(() => Object.fromEntries(CHANNELS.map((name) => [name, false])));
  const [channelBudgets, setChannelBudgets] = useState(() => Object.fromEntries(CHANNELS.map((name) => [name, 0])));
  const [roas, setRoas] = useState(() => Object.fromEntries(CHANNELS.map((name) => [name, ""])));

  const [completedRun, setCompletedRun] = useState(null);
  const result = completedRun?.storageKey === campaignStorageKey && completedRun?.datasetId === datasetId
    ? completedRun.result
    : null;
  const [loading, setLoading] = useState(false);
  const [loadingDatasets, setLoadingDatasets] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!businessId) { setDatasets([]); return; }
      setLoadingDatasets(true);
      try {
        const response = await getAllDatasets(businessId);
        if (!active) return;
        setDatasets((response.data || []).filter((d) =>
          d.ingestion_status === "completed" && d.is_preprocessed === true
        ));
      } catch (e) {
        if (active) setError(e.message || "Unable to load datasets.");
      } finally {
        if (active) setLoadingDatasets(false);
      }
    }
    load();
    return () => { active = false; };
  }, [businessId]);

  useEffect(() => {
    let active = true;
    async function loadColumns() {
      setColumns([]);
      setColumnMap({});
      setCompletedRun(null);
      setError("");
      if (!datasetId || !businessId) return;
      const response = await getDatasetColumns(businessId, Number(datasetId));
      if (!active) return;
      if (response.success && Array.isArray(response.data)) {
        setColumns(response.data.map((c) => c.column_name || c.name).filter(Boolean));
      } else if (response.message) {
        setError(response.message + " Automatic column detection can still be attempted.");
      }
    }
    loadColumns();
    return () => { active = false; };
  }, [datasetId, businessId]);

  const runAnalysis = async () => {
    if (!datasetId) { setError("Please select a dataset."); return; }
    const days = horizon === "custom" ? Number(customHorizon) : Number(horizon);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError("Prediction period must be between 1 and 365 days."); return;
    }
    const customerCount = Number(virtualCustomerCount);
    if (!Number.isInteger(customerCount) || customerCount < 1 || customerCount > 10000) {
      setError("Total Virtual Customers must be between 1 and 10,000.");
      return;
    }
    setLoading(true);
    setError("");
    setCompletedRun(null);
    try {
      const enabledChannels = CHANNELS.filter((name) => selectedChannels[name]);
      if (!enabledChannels.length) {
        setError("Select at least one advertising platform.");
        setLoading(false);
        return;
      }
      const allocatedTotal = enabledChannels.reduce((sum, name) => sum + Number(channelBudgets[name] || 0), 0);
      if (Math.abs(allocatedTotal - Number(budget)) > 0.01) {
        setError("The sum of selected platform budgets (" + money(allocatedTotal) + ") must equal the total campaign budget (" + money(budget) + ").");
        setLoading(false);
        return;
      }
      const missingRoas = enabledChannels.filter((name) => !(Number(roas[name]) > 0));
      if (missingRoas.length) {
        setError("Enter an expected ROAS greater than zero for: " + missingRoas.join(", "));
        setLoading(false);
        return;
      }
      const channelRoas = {};
      enabledChannels.forEach((name) => {
        channelRoas[name] = {
          roas: Number(roas[name]),
          budget: Number(channelBudgets[name]),
          max_share: 1,
        };
      });
      const response = await apiClient.post(
        "/business/" + businessId + "/crowdmind/analyze/",
        {
          dataset_id: Number(datasetId),
          horizon_days: days,
          clusters: Number(clusters),
          virtual_customer_count: customerCount,
          budget: Number(budget),
          channel_roas: channelRoas,
          columns: Object.fromEntries(Object.entries(columnMap).filter((entry) => entry[1])),
        }
      );
      if (!response.data || !response.data.success) throw new Error("Analysis could not be completed.");
      const analysis = response.data.data;
      const optimization = analysis.campaign_optimization;
      const simulation = analysis.campaign_simulation;
      const dataset = datasets.find((item) => String(item.id) === datasetId);
      setCompletedRun({
        result: analysis,
        storageKey: campaignStorageKey,
        datasetId,
        scenario: optimization?.status === "optimized" ? {
          datasetId,
          datasetName: dataset?.dataset_title || dataset?.file_name || ("Dataset " + datasetId),
          days,
          mapping: JSON.stringify(Object.entries(analysis.columns_used ?? {}).sort()),
          platforms: optimization.allocations.map((allocation) => allocation.channel),
          budget: optimization.allocated_budget ?? optimization.budget,
          revenue: optimization.estimated_revenue,
          ...(Object.hasOwn(optimization, "estimated_roas") ? {
            estimatedRoas: optimization.estimated_roas,
            historicalAov: optimization.historical_aov,
          } : {}),
          purchases: optimization.simulated_purchases ?? simulation?.days?.at(-1)?.counts?.[4] ?? null,
          shoppers: simulation?.customer_count ?? null,
        } : null,
      });
    } catch (e) {
      setError((e.response && e.response.data && e.response.data.message) || e.message || "CrowdMind analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const prediction = result && result.prediction;
  const segmentation = result && result.segmentation;
  const campaign = result && result.campaign_optimization;

  return <main className="min-h-screen bg-slate-50 p-4 md:p-7">
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-indigo-100 p-3 text-indigo-700"><BrainCircuit className="h-7 w-7" /></div>
          <div><h1 className="text-2xl font-bold text-slate-900 md:text-3xl">CrowdMind AI</h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-500">Customer intelligence, purchase prediction, segmentation and campaign planning powered by your selected dataset.</p></div>
        </div>
        <span className="w-fit rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">Dataset-driven marketing intelligence</span>
      </header>

      <Panel title="Analysis configuration" description="Select a processed dataset and configure the prediction period, customer segments and campaign assumptions.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="text-sm font-medium text-slate-700">Dataset
            <select value={datasetId} onChange={(e) => setDatasetId(e.target.value)} disabled={loadingDatasets} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal">
              <option value="">{loadingDatasets ? "Loading datasets..." : "Select a dataset"}</option>
              {datasets.map((d) => <option key={d.id} value={d.id}>{d.dataset_title || d.file_name || ("Dataset " + d.id)}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Purchase prediction period
            <select value={horizon} onChange={(e) => setHorizon(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal">
              <option value="7">Next 7 days</option><option value="14">Next 14 days</option><option value="30">Next 30 days</option><option value="60">Next 60 days</option><option value="90">Next 90 days</option><option value="custom">Custom period</option>
            </select>
            {horizon === "custom" && <input type="number" min="1" max="365" value={customHorizon} onChange={(e) => setCustomHorizon(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />}
          </label>
          <label className="text-sm font-medium text-slate-700">Number of customer segments
            <select value={clusters} onChange={(e) => setClusters(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal">
              {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} segments</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Total Virtual Customers
            <input type="number" min="1" max="10000" value={virtualCustomerCount} onChange={(e) => setVirtualCustomerCount(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
          </label>
          <label className="text-sm font-medium text-slate-700">Campaign budget (dataset currency)
            <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
          </label>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-800">Column mapping <span className="font-normal text-slate-500">(Leave on Auto-detect to use automatic detection)</span></h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(FIELDS).map(([key, label]) => <label key={key} className="text-xs font-medium text-slate-600">{label}
              <select value={columnMap[key] || ""} onChange={(e) => setColumnMap((old) => ({ ...old, [key]: e.target.value }))} disabled={!columns.length} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal">
                <option value="">Auto-detect</option>{columns.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>)}
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-800">Choose your marketing platforms and allocate budget</h3>
          <p className="mb-3 text-xs text-slate-500">Choose any combination of platforms below. Meta covers Facebook and Instagram advertising. Enter a planned budget and expected ROAS for each selected platform. Their budgets must add up to the total campaign budget.</p>
          <div className="grid gap-3 lg:grid-cols-3">
            {CHANNELS.map((channel) => <div key={channel} className={"rounded-xl border p-4 " + (selectedChannels[channel] ? "border-indigo-300 bg-indigo-50/40" : "border-slate-200 bg-slate-50")}>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                <input type="checkbox" checked={selectedChannels[channel]} onChange={(e) => {
                  const checked = e.target.checked;
                  setSelectedChannels((old) => ({ ...old, [channel]: checked }));
                  if (!checked) setChannelBudgets((old) => ({ ...old, [channel]: 0 }));
                }} className="h-4 w-4 accent-indigo-600" />
                {channel}
              </label>
              {selectedChannels[channel] ? <>
                <label className="mt-4 block text-xs font-medium text-slate-600">Planned budget
                  <input type="number" min="0" step="0.01" value={channelBudgets[channel]} onChange={(e) => setChannelBudgets((old) => ({ ...old, [channel]: e.target.value }))} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal" />
                </label>
                <label className="mt-3 block text-xs font-medium text-slate-600">Expected ROAS
                  <input type="number" min="0" step="0.1" placeholder="e.g. 3.0" value={roas[channel]} onChange={(e) => setRoas((old) => ({ ...old, [channel]: e.target.value }))} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal" />
                </label>
              </> : <p className="mt-4 text-xs text-slate-500">Not selected — no budget will be assigned.</p>}
            </div>)}
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-2 rounded-lg bg-slate-100 p-3 text-sm">
            <span>Allocated platform budget: <strong>{money(CHANNELS.filter((name) => selectedChannels[name]).reduce((sum, name) => sum + Number(channelBudgets[name] || 0), 0))}</strong></span>
            <span>Total campaign budget: <strong>{money(budget)}</strong></span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={runAnalysis} disabled={loading || !datasetId} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}{loading ? "Analyzing dataset..." : "Run CrowdMind Analysis"}
          </button>
          <span className="text-xs text-slate-500">Training and analytics run on the selected dataset.</span>
        </div>
        {datasets.length === 0 && !loadingDatasets && <p className="mt-3 text-sm text-amber-700">No completed, preprocessed datasets are available.</p>}
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </Panel>

      {result && <>
        <Panel title="Business and customer overview" description="Metrics calculated from the uploaded dataset records.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Transactions" value={money(result.overview.transactions)} />
            <Metric label="Unique customers" value={money(result.overview.customers)} />
            <Metric label="Recorded revenue" value={money(result.overview.revenue)} />
            <Metric label="Average transaction value" value={money(result.overview.average_order_value)} />
          </div>
          <p className="mt-3 text-xs text-slate-500">Data range: {result.overview.date_start} to {result.overview.date_end}. {result.overview.currency_note}</p>
          <div className="mt-4 grid gap-2 md:grid-cols-2">{(result.insights || []).map((insight, i) => <div key={i} className="flex gap-2 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900"><Sparkles className="mt-0.5 h-4 w-4 shrink-0" />{insight}</div>)}</div>
        </Panel>

        <Panel title="Customer purchase prediction" description={"Predicting repeat purchase in the next " + (prediction ? prediction.horizon_days : "") + " days from a chronological future window."}>
          {prediction ? <>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <Metric label="Selected model" value={prediction.selected_model} />
              <Metric label="Training customers" value={money(prediction.training_customers)} />
              <Metric label="Future purchasers in label window" value={percent(prediction.positive_class_pct)} />
            </div>
            <div className="mb-5 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Model</th><th className="py-2 pr-4">Accuracy</th><th className="py-2 pr-4">Precision</th><th className="py-2 pr-4">Recall</th><th className="py-2 pr-4">F1</th><th className="py-2">ROC-AUC</th></tr></thead>
              <tbody>{prediction.models.map((m) => <tr key={m.model} className="border-b border-slate-100"><td className="py-3 pr-4 font-medium">{m.model}{m.model === prediction.selected_model && <span className="ml-2 rounded bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">Selected</span>}</td><td className="py-3 pr-4">{percent(m.accuracy * 100)}</td><td className="py-3 pr-4">{percent(m.precision * 100)}</td><td className="py-3 pr-4">{percent(m.recall * 100)}</td><td className="py-3 pr-4">{percent(m.f1_score * 100)}</td><td className="py-3">{percent(m.roc_auc * 100)}</td></tr>)}</tbody>
            </table></div>
            <p className="mb-3 text-xs text-slate-500">{prediction.evaluation_note}</p>
          </> : <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{result.prediction_error || "Purchase prediction could not be generated."}</p>}
        </Panel>

        <Panel title="AI customer segmentation" description="RFM-based groups using recency, purchase frequency and monetary value.">
          {segmentation ? <>
            <p className="mb-4 text-sm text-slate-500">{segmentation.meta.customers} customers · {segmentation.meta.clusters} clusters · Silhouette score: {segmentation.meta.silhouette_score}</p>
            <div className="grid gap-3 md:grid-cols-2">{segmentation.segments.map((s) => <div key={s.segment} className="rounded-lg border border-slate-200 p-4">
              <div className="flex justify-between gap-2"><h3 className="font-semibold text-slate-900">{s.segment}</h3><span className="text-sm text-indigo-700">{money(s.customers)} customers</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: Math.min(100, s.customer_share_pct) + "%" }} /></div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500"><span>Avg orders: {Number(s.avg_orders).toFixed(1)}</span><span>Avg spend: {money(s.avg_spend)}</span><span>Avg recency: {Number(s.avg_recency_days).toFixed(1)} days</span><span>Revenue share: {percent(s.revenue_share_pct)}</span></div>
            </div>)}</div>
          </> : <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{result.segmentation_error}</p>}
        </Panel>

        <Panel title="Live Campaign Simulation" description="One modeled run, showing up to 200 virtual shoppers. Each purchasing shopper represents one order. Other funnel outcomes use illustrative rates.">
          {campaign?.aov_error
            ? <p className="text-sm text-amber-800">{campaign.aov_error}</p>
            : <CampaignSimulation simulation={result.campaign_simulation} />}
        </Panel>

        <Panel title="Channel ROAS comparison" description="Per-channel projections use the entered budgets and assumed ROAS.">
          {result.channel_roas_comparison && result.channel_roas_comparison.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500"><tr><th className="py-2 pr-3">Channel</th><th className="py-2 pr-3">Entered ROAS</th><th className="py-2 pr-3">Reference budget</th><th className="py-2">Estimated revenue</th></tr></thead>
              <tbody>{result.channel_roas_comparison.map((item) => <tr key={item.channel} className="border-b border-slate-100"><td className="py-3 pr-3 font-medium">{item.channel}</td><td className="py-3 pr-3">{item.assumed_roas}x</td><td className="py-3 pr-3">{money(item.reference_budget)}</td><td className="py-3">{money(item.estimated_revenue_at_equal_split)}</td></tr>)}</tbody>
            </table>
          </div> : <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Enter a positive ROAS for Meta, Google or TikTok to see its channel-level calculation.</p>}
        </Panel>

        <Panel title="Marketing campaign budget optimizer" description="Estimated revenue uses simulated purchases and historical average order value.">
          {campaign && campaign.status === "optimized" ? <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Ad spend" value={money(campaign.allocated_budget)} />
              <Metric label="Historical AOV" value={estimate(campaign.historical_aov)} />
              <Metric label="Estimated revenue" value={estimate(campaign.estimated_revenue)} />
              <Metric label="Estimated ROAS" value={Number.isFinite(campaign.estimated_roas) ? money(campaign.estimated_roas) + "\u00d7" : "Unavailable"} />
            </div>
            <div className="space-y-3">{campaign.allocations.map((a) => <div key={a.channel} className="rounded-lg border border-slate-200 p-4">
              <div className="mb-2 flex justify-between gap-3 text-sm"><strong>{a.channel}</strong><span>{percent(a.allocation_pct)} · {money(a.budget)}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: a.allocation_pct + "%" }} /></div>
              <p className="mt-2 text-xs text-slate-500">Assumed ROAS: {a.assumed_roas}x · Estimated revenue: {money(a.estimated_revenue)}</p>
            </div>)}</div>
            <p className="mt-3 text-xs text-slate-500">Entered ROAS guides the simulation. Estimated ROAS uses simulated revenue divided by ad spend.</p>
          </> : <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{campaign && campaign.message ? campaign.message : "Enter expected ROAS values to run campaign allocation."}</p>}
        </Panel>
      </>}

      {campaignStorageKey && <Panel title="Campaign Planner" description="Saved results are available in this browser for your account and business.">
        <CampaignComparison key={campaignStorageKey} storageKey={campaignStorageKey} run={result ? completedRun.scenario : null} />
      </Panel>}
    </div>
  </main>;
}
