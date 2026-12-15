import { useEffect, useState } from "react";

const STATES = [
  { label: "Not reached", color: "#dce5e7" },
  { label: "Saw advertisement", color: "#6f9ed9" },
  { label: "Interested", color: "#a982d4" },
  { label: "Engaged", color: "#dfad47" },
  { label: "Purchased", color: "#24896b" },
  { label: "Lost interest", color: "#c96273" },
];

export default function CampaignSimulation({ simulation }) {
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const days = simulation?.days;
  const lastDay = (days?.length ?? 0) - 1;

  useEffect(() => {
    if (!playing || day >= lastDay) return;
    const timer = setTimeout(() => {
      setDay(day + 1);
      if (day + 1 === lastDay) setPlaying(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [day, lastDay, playing]);

  const frame = days?.[day];
  if (!frame) {
    return <p className="text-sm text-slate-600">Run a fresh campaign simulation to view shopper playback.</p>;
  }

  const buttonClass = "rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50";
  return <>
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <button type="button" className={buttonClass + " bg-indigo-50"} disabled={lastDay === 0} onClick={() => {
        if (!playing && day === lastDay) setDay(0);
        setPlaying(!playing);
      }}>{playing ? "Pause" : "Play"}</button>
      <button type="button" className={buttonClass} onClick={() => {
        setPlaying(false);
        setDay(0);
      }}>Reset</button>
      <input type="range" aria-label="Simulation day" aria-valuetext={"Day " + (day + 1)}
        min={0} max={lastDay} value={day} disabled={lastDay === 0}
        className="min-w-20 flex-1 accent-indigo-700" onChange={(event) => {
          setPlaying(false);
          setDay(Number(event.target.value));
        }} />
      <span className="min-w-16 text-right text-sm font-semibold text-slate-900">Day {day + 1}</span>
    </div>
    <div aria-hidden="true"
      className="grid grid-cols-[repeat(10,minmax(0,1fr))] gap-1 rounded-xl bg-[#eff5fb] p-2 sm:grid-cols-[repeat(20,minmax(0,1fr))] sm:p-3 lg:grid-cols-[repeat(25,minmax(0,1fr))]">
      {frame.states.map((state, shopper) =>
        <div key={shopper} title={"Shopper " + (shopper + 1) + " · " + STATES[state].label}
          className="aspect-square rounded-sm transition-colors duration-200 motion-reduce:transition-none"
          style={{ backgroundColor: STATES[state].color }} />
      )}
    </div>
    <p className="mb-2 mt-4 text-xs text-slate-600">
      Showing {frame.states.length.toLocaleString()} shoppers. Day {day + 1} totals for all {simulation.customer_count.toLocaleString()} shoppers in this run.
    </p>
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700">
      {STATES.map(({ label, color }, index) => <li key={label} className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />
        {label} <strong>{frame.counts[index].toLocaleString()}</strong>
      </li>)}
    </ul>
  </>;
}
