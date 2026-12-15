import { useState } from "react";

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const format = (value) => Number.isFinite(value) ? number.format(value) : "Unavailable";

function readCampaigns(storageKey) {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (!Array.isArray(saved)) throw new Error("Invalid saved campaigns");
  return saved.filter((campaign) => typeof campaign?.id === "string" && typeof campaign?.name === "string");
}

function estimatedRoas(campaign) {
  if (!Number.isFinite(campaign.budget) || campaign.budget <= 0 ||
      !Number.isFinite(campaign.revenue) || campaign.revenue < 0) return null;
  const roas = Object.hasOwn(campaign, "estimatedRoas")
    ? campaign.estimatedRoas
    : campaign.revenue / campaign.budget;
  return Number.isFinite(roas) ? roas : null;
}

function getRecommendation(first, second) {
  if (!first || !second || first.id === second.id) {
    return ["Select two distinct saved campaigns.", "Recommendations use estimated ROAS."];
  }
  const firstRoas = estimatedRoas(first);
  const secondRoas = estimatedRoas(second);
  if (firstRoas === null || secondRoas === null) {
    return ["No recommendation available.", "Both campaigns need projected revenue and positive ad spend."];
  }
  if (!first.datasetId || !Number.isInteger(first.days) ||
      first.datasetId !== second.datasetId || first.days !== second.days ||
      first.mapping !== second.mapping) {
    return ["No recommendation available.", "Compare campaigns using the same dataset, column mapping, and duration."];
  }
  if (Object.hasOwn(first, "estimatedRoas") !== Object.hasOwn(second, "estimatedRoas")) {
    return ["No recommendation available.", "Rerun and save the older campaign to compare both using historical AOV."];
  }
  if (firstRoas === secondRoas) {
    return ["The campaigns are tied.", "Both have the same estimated ROAS (projected revenue divided by ad spend)."];
  }
  const winner = firstRoas > secondRoas ? first : second;
  return [
    "Recommended campaign: " + winner.name,
    "It has the higher estimated ROAS (projected revenue divided by ad spend).",
  ];
}

const metrics = [
  ["Dataset", (campaign) => campaign.datasetName || "Unavailable"],
  ["Duration", (campaign) => Number.isInteger(campaign.days) ? campaign.days + " days" : "Unavailable"],
  ["Advertising platforms", (campaign) => campaign.platforms?.join(", ") || "Unavailable"],
  ["Simulated purchases", (campaign) => Number.isFinite(campaign.purchases)
    ? format(campaign.purchases) + " of " + format(campaign.shoppers) + " shoppers"
    : "Unavailable"],
  ["Ad spend", (campaign) => format(campaign.budget)],
  ["Estimated revenue", (campaign) => format(campaign.revenue)],
  ["Estimated ROAS", (campaign) => {
    const roas = estimatedRoas(campaign);
    return roas === null ? "Unavailable" : format(roas) + "×";
  }],
];

export default function CampaignComparison({ storageKey, run }) {
  const [saved, setSaved] = useState(() => {
    try {
      return { campaigns: readCampaigns(storageKey), error: "" };
    } catch {
      return { campaigns: [], error: "Saved campaigns could not be read from this browser." };
    }
  });
  const [name, setName] = useState("");
  const [firstId, setFirstId] = useState("");
  const [secondId, setSecondId] = useState("");
  const [status, setStatus] = useState("");
  const first = saved.campaigns.find((campaign) => campaign.id === firstId);
  const second = saved.campaigns.find((campaign) => campaign.id === secondId);
  const recommendation = getRecommendation(first, second);

  function saveCampaign(event) {
    event.preventDefault();
    if (!run || !name.trim()) return;
    try {
      const campaigns = readCampaigns(storageKey);
      const campaignName = name.trim();
      if (campaigns.some((campaign) => campaign.name.toLowerCase() === campaignName.toLowerCase())) {
        setStatus("Choose a different campaign name.");
        return;
      }
      const campaign = { ...run, id: crypto.randomUUID(), name: campaignName };
      const updated = [...campaigns, campaign];
      localStorage.setItem(storageKey, JSON.stringify(updated));
      setSaved({ campaigns: updated, error: "" });
      if (!firstId) setFirstId(campaign.id);
      else if (!secondId) setSecondId(campaign.id);
      setName("");
      setStatus("Saved " + campaignName + ".");
    } catch {
      setStatus("This browser could not save the campaign.");
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
  function campaignPicker(label, value, onChange, otherId) {
    return <label className="text-sm font-medium text-slate-700">
      {label}
      <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Select a saved campaign</option>
        {saved.campaigns.map((campaign) => <option key={campaign.id} value={campaign.id} disabled={campaign.id === otherId}>
          {campaign.name}
        </option>)}
      </select>
    </label>;
  }

  return <>
    <div className="mb-5 border-b border-slate-200 pb-5">
      <h3 className="text-sm font-semibold text-slate-900">Save campaign results</h3>
      {run ? <form onSubmit={saveCampaign} className="mt-2 flex flex-wrap items-end gap-3">
        <label className="min-w-52 text-sm font-medium text-slate-700">
          Campaign name
          <input className={inputClass} maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          type="submit" disabled={!name.trim()}>Save campaign</button>
      </form> : <p className="mt-1 text-sm text-slate-600">Run CrowdMind Analysis to save a campaign scenario.</p>}
      {saved.error && <p role="alert" className="mt-2 text-sm text-amber-800">{saved.error}</p>}
      <p role="status" className="mt-2 text-sm text-slate-600">{status}</p>
    </div>

    <h3 className="mb-3 text-base font-semibold text-slate-900">Compare Campaigns</h3>
    {saved.campaigns.length < 2 && <p className="mb-3 text-sm text-slate-600">Save two campaign scenarios to compare their results.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {campaignPicker("First campaign", firstId, setFirstId, secondId)}
      {campaignPicker("Second campaign", secondId, setSecondId, firstId)}
    </div>
    {first && second && first.id !== second.id && <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[420px] table-fixed border-collapse text-left text-sm">
        <thead className="bg-slate-100 text-slate-900">
          <tr><th scope="col" className="p-3">Metric</th>
            <th scope="col" className="break-words p-3">{first.name}</th>
            <th scope="col" className="break-words p-3">{second.name}</th></tr>
        </thead>
        <tbody>
          {metrics.map(([label, value]) => <tr key={label} className="border-b border-slate-200 align-top">
            <th scope="row" className="p-3 font-medium">{label}</th>
            <td className="break-words p-3">{value(first)}</td>
            <td className="break-words p-3">{value(second)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>}
    <div className="mt-5 rounded-lg bg-indigo-50 p-4 text-sm text-indigo-950" aria-live="polite">
      <h3 className="mb-1 font-semibold">Recommendations</h3>
      <p>{recommendation[0]}</p>
      <p>{recommendation[1]}</p>
    </div>
  </>;
}
