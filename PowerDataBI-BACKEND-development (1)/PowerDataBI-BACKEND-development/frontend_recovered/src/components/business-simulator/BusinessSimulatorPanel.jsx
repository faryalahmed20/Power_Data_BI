
import React, { useMemo, useState } from "react";

const initialValues = {
  units: 1000,
  price: 25,
  variableCost: 10,
  fixedCosts: 5000,
};

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function BusinessSimulatorPanel({
  onClose,
  businessName,
  dashboardName,
}) {
  const [currency, setCurrency] = useState("USD");

  const [baseline, setBaseline] = useState(initialValues);

  const [changes, setChanges] = useState({
    price: 0,
    volume: 0,
    variableCost: 0,
    fixedCosts: 0,
  });

  const [scenarios, setScenarios] = useState([]);
  const [scenarioName, setScenarioName] = useState("");

  const currencySymbols = {
    USD: "$",
    PKR: "Rs. ",
    EUR: "€",
    GBP: "£",
  };

  const symbol = currencySymbols[currency];

  const calculateMetrics = (values) => {
    const revenue = values.units * values.price;
    const totalVariableCost = values.units * values.variableCost;
    const totalCosts = totalVariableCost + values.fixedCosts;
    const profit = revenue - totalCosts;

    const margin =
      revenue > 0 ? (profit / revenue) * 100 : 0;

    const breakEvenUnits =
      values.price > values.variableCost
        ? Math.ceil(
            values.fixedCosts /
              (values.price - values.variableCost)
          )
        : null;

    return {
      revenue,
      totalVariableCost,
      totalCosts,
      profit,
      margin,
      breakEvenUnits,
    };
  };

  const scenarioValues = useMemo(() => {
    return {
      units: Math.max(
        0,
        baseline.units * (1 + changes.volume / 100)
      ),
      price: Math.max(
        0,
        baseline.price * (1 + changes.price / 100)
      ),
      variableCost: Math.max(
        0,
        baseline.variableCost *
          (1 + changes.variableCost / 100)
      ),
      fixedCosts: Math.max(
        0,
        baseline.fixedCosts *
          (1 + changes.fixedCosts / 100)
      ),
    };
  }, [baseline, changes]);

  const baselineMetrics = useMemo(
    () => calculateMetrics(baseline),
    [baseline]
  );

  const scenarioMetrics = useMemo(
    () => calculateMetrics(scenarioValues),
    [scenarioValues]
  );

  const updateBaseline = (key, value) => {
    setBaseline((previous) => ({
      ...previous,
      [key]: Math.max(0, Number(value) || 0),
    }));
  };

  const updateChange = (key, value) => {
    setChanges((previous) => ({
      ...previous,
      [key]: Number(value) || 0,
    }));
  };

  const saveScenario = () => {
    const name =
      scenarioName.trim() ||
      `Scenario ${scenarios.length + 1}`;

    const newScenario = {
      id: Date.now(),
      name,
      values: { ...scenarioValues },
      metrics: { ...scenarioMetrics },
    };

    setScenarios((previous) => [
      ...previous,
      newScenario,
    ]);

    setScenarioName("");
  };

  const resetSimulator = () => {
    setBaseline(initialValues);

    setChanges({
      price: 0,
      volume: 0,
      variableCost: 0,
      fixedCosts: 0,
    });
  };

  const getDifference = (current, original) => {
    if (original === 0) {
      return current === 0 ? "0%" : "New";
    }

    const difference =
      ((current - original) / Math.abs(original)) * 100;

    return `${difference > 0 ? "+" : ""}${difference.toFixed(1)}%`;
  };

  const MetricCard = ({
    title,
    baselineValue,
    scenarioValue,
    isCurrency = true,
    suffix = "",
  }) => {
    const difference = scenarioValue - baselineValue;

    return (
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-medium text-gray-500">
          {title}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-gray-400">Baseline</p>
            <p className="mt-1 text-lg font-semibold text-gray-700">
              {isCurrency ? symbol : ""}
              {formatNumber(baselineValue)}
              {suffix}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-400">Scenario</p>
            <p className="mt-1 text-lg font-bold text-blue-600">
              {isCurrency ? symbol : ""}
              {formatNumber(scenarioValue)}
              {suffix}
            </p>
          </div>
        </div>

        <div className="mt-3 border-t border-gray-100 pt-2">
          <span
            className={`text-sm font-semibold ${
              difference >= 0
                ? "text-green-600"
                : "text-red-600"
            }`}
          >
            {difference > 0 ? "+" : ""}
            {isCurrency
              ? symbol + formatNumber(difference)
              : formatNumber(difference) + suffix}
          </span>

          <span className="ml-2 text-xs text-gray-400">
            {getDifference(scenarioValue, baselineValue)}
          </span>
        </div>
      </div>
    );
  };

  const InputField = ({ label, value, onChange, step = 1 }) => (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-600">
        {label}
      </label>

      <input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );

  const ScenarioControl = ({
    label,
    value,
    onChange,
    description,
  }) => (
    <div className="rounded-xl border border-gray-200 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label className="text-sm font-semibold text-gray-700">
          {label}
        </label>

        <span className="rounded-md bg-blue-50 px-2 py-1 text-sm font-bold text-blue-700">
          {value > 0 ? "+" : ""}
          {value}%
        </span>
      </div>

      <input
        type="range"
        min="-50"
        max="100"
        step="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer accent-blue-600"
      />

      <p className="mt-2 text-xs text-gray-500">
        {description}
      </p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-3 sm:p-6">
      <div className="mx-auto my-4 max-w-6xl rounded-2xl bg-gray-50 shadow-2xl">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl bg-white px-5 py-4 border-b">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Business Simulator
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Test business decisions and compare financial outcomes.
            </p>

            {(businessName || dashboardName) && (
              <p className="mt-1 text-xs text-gray-400">
                {businessName || ""}{" "}
                {dashboardName ? `• ${dashboardName}` : ""}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
            >
              <option value="USD">USD ($)</option>
              <option value="PKR">PKR (Rs.)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>

            <button
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-gray-500 transition hover:bg-red-50 hover:text-red-600"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5">

          {/* Baseline Inputs */}
          <section>
            <div className="mb-3">
              <h3 className="text-lg font-bold text-gray-800">
                1. Business Baseline
              </h3>

              <p className="text-sm text-gray-500">
                Enter your current business performance figures.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <InputField
                label="Monthly Units Sold"
                value={baseline.units}
                onChange={(v) => updateBaseline("units", v)}
              />

              <InputField
                label={`Selling Price (${symbol})`}
                value={baseline.price}
                onChange={(v) => updateBaseline("price", v)}
                step="0.01"
              />

              <InputField
                label={`Variable Cost Per Unit (${symbol})`}
                value={baseline.variableCost}
                onChange={(v) => updateBaseline("variableCost", v)}
                step="0.01"
              />

              <InputField
                label={`Monthly Fixed Costs (${symbol})`}
                value={baseline.fixedCosts}
                onChange={(v) => updateBaseline("fixedCosts", v)}
                step="0.01"
              />
            </div>
          </section>

          {/* Scenario Controls */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-gray-800">
                  2. What-If Scenario
                </h3>

                <p className="text-sm text-gray-500">
                  Adjust the sliders to simulate business changes.
                </p>
              </div>

              <button
                onClick={resetSimulator}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-100"
              >
                Reset Changes
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ScenarioControl
                label="Selling Price"
                value={changes.price}
                onChange={(v) => updateChange("price", v)}
                description="Increase or decrease your product selling price."
              />

              <ScenarioControl
                label="Sales Volume"
                value={changes.volume}
                onChange={(v) => updateChange("volume", v)}
                description="Simulate changes in the number of units sold."
              />

              <ScenarioControl
                label="Variable Cost"
                value={changes.variableCost}
                onChange={(v) => updateChange("variableCost", v)}
                description="Simulate changes in per-unit variable costs."
              />

              <ScenarioControl
                label="Fixed Costs"
                value={changes.fixedCosts}
                onChange={(v) => updateChange("fixedCosts", v)}
                description="Simulate changes in monthly fixed expenses."
              />
            </div>
          </section>

          {/* Results */}
          <section>
            <div className="mb-3">
              <h3 className="text-lg font-bold text-gray-800">
                3. Financial Results
              </h3>

              <p className="text-sm text-gray-500">
                Compare your current baseline with the simulated scenario.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <MetricCard
                title="Revenue"
                baselineValue={baselineMetrics.revenue}
                scenarioValue={scenarioMetrics.revenue}
              />

              <MetricCard
                title="Total Variable Cost"
                baselineValue={baselineMetrics.totalVariableCost}
                scenarioValue={scenarioMetrics.totalVariableCost}
              />

              <MetricCard
                title="Total Costs"
                baselineValue={baselineMetrics.totalCosts}
                scenarioValue={scenarioMetrics.totalCosts}
              />

              <MetricCard
                title="Net Profit"
                baselineValue={baselineMetrics.profit}
                scenarioValue={scenarioMetrics.profit}
              />

              <MetricCard
                title="Profit Margin"
                baselineValue={baselineMetrics.margin}
                scenarioValue={scenarioMetrics.margin}
                isCurrency={false}
                suffix="%"
              />

              <MetricCard
                title="Break-Even Units"
                baselineValue={baselineMetrics.breakEvenUnits ?? 0}
                scenarioValue={scenarioMetrics.breakEvenUnits ?? 0}
                isCurrency={false}
              />
            </div>

            {scenarioMetrics.breakEvenUnits === null && (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
                Selling price must be higher than variable cost to calculate break-even units.
              </p>
            )}
          </section>

          {/* Save Scenario */}
          <section className="rounded-xl border bg-white p-4">
            <h3 className="text-lg font-bold text-gray-800">
              4. Save Scenario
            </h3>

            <p className="mb-3 mt-1 text-sm text-gray-500">
              Save your current simulation for comparison.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Enter scenario name (e.g. Price Increase)"
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500"
              />

              <button
                onClick={saveScenario}
                className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white transition hover:bg-blue-700"
              >
                Save Scenario
              </button>
            </div>

            {scenarios.length > 0 && (
              <div className="mt-5 space-y-3">
                <h4 className="font-semibold text-gray-700">
                  Saved Scenarios ({scenarios.length})
                </h4>

                {scenarios.map((scenario) => (
                  <div
                    key={scenario.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-3"
                  >
                    <div>
                      <p className="font-semibold text-gray-800">
                        {scenario.name}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        Revenue: {symbol}
                        {formatNumber(scenario.metrics.revenue)}
                        {" | "}
                        Profit: {symbol}
                        {formatNumber(scenario.metrics.profit)}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        setScenarios((previous) =>
                          previous.filter(
                            (item) => item.id !== scenario.id
                          )
                        )
                      }
                      className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Formula Explanation */}
          <section className="rounded-xl border border-blue-100 bg-blue-50 p-4">
            <h3 className="font-bold text-blue-900">
              How the Simulator Works
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-blue-900 sm:grid-cols-2">
              <p>Revenue = Units Sold × Selling Price</p>
              <p>Variable Cost = Units Sold × Variable Cost Per Unit</p>
              <p>Total Costs = Variable Costs + Fixed Costs</p>
              <p>Net Profit = Revenue − Total Costs</p>
              <p>Profit Margin = (Net Profit ÷ Revenue) × 100</p>
              <p>Break-Even Units = Fixed Costs ÷ Contribution Per Unit</p>
            </div>

            <p className="mt-3 border-t border-blue-200 pt-3 text-xs text-blue-800">
              This simulator uses mathematical formulas and user-entered
              assumptions. It does not call an AI model or automatically
              retrieve historical dataset values. Saved scenarios remain
              available only while this panel is open.
            </p>
          </section>

        </div>
      </div>
    </div>
  );
}
