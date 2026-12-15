
import { useContext, useEffect, useState } from "react";
import { BusinessContext } from "./MainHome";
import {
  getAllDatasets,
  getDatasetColumns,
  getDatasetRecords,
} from "../services/datasetService";

// ---------- Helper Functions ----------

const toNumber = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);

  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeKey = (key) =>
  String(key).toLowerCase().replace(/[^a-z0-9]/g, "");

const getField = (row, candidates) => {
  if (!row) return undefined;

  const entries = Object.entries(row);

  for (const candidate of candidates) {
    const match = entries.find(
      ([key]) => normalizeKey(key) === normalizeKey(candidate)
    );

    if (match && match[1] !== null && match[1] !== undefined) {
      return match[1];
    }
  }

  return undefined;
};

const formatPKR = (value) =>
  `PKR ${Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 0,
  })}`;

const formatPercent = (value) =>
  `${Number(value || 0).toFixed(1)}%`;

export default function BusinessSimulatorPage() {
  const { currentBusiness } = useContext(BusinessContext);

  // ---------- Dataset State ----------

  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState("");
  const [columns, setColumns] = useState([]);
  const [records, setRecords] = useState([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingColumns, setIsLoadingColumns] = useState(false);
  const [error, setError] = useState("");

  // ---------- Simulation Assumptions ----------

  const [orderGrowth, setOrderGrowth] = useState(10);
  const [averageOrderChange, setAverageOrderChange] = useState(5);
  const [variableCostPercent, setVariableCostPercent] = useState(40);
  const [fixedCosts, setFixedCosts] = useState(50000);

  // ---------- Saved Scenarios ----------

  const [scenarios, setScenarios] = useState([]);

  // ---------- Load Datasets ----------

  useEffect(() => {
    let cancelled = false;

    const loadDatasets = async () => {
      if (!currentBusiness?.id) {
        setDatasets([]);
        return;
      }

      setIsLoading(true);
      setError("");

      try {
        const response = await getAllDatasets(currentBusiness.id);

        if (cancelled) return;

        if (response.success) {
          const readyDatasets = (response.data || []).filter(
            (dataset) =>
              dataset.ingestion_status === "completed" &&
              dataset.is_preprocessed === true
          );

          setDatasets(readyDatasets);
        } else {
          setDatasets([]);
          setError(response.message || "Could not load datasets.");
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Error loading datasets:", err);
          setDatasets([]);
          setError("Unable to load datasets. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadDatasets();

    return () => {
      cancelled = true;
    };
  }, [currentBusiness?.id]);

  // ---------- Dataset Selection ----------

  const handleDatasetChange = async (e) => {
    const datasetId = e.target.value;

    setSelectedDataset(datasetId);
    setColumns([]);
    setRecords([]);
    setScenarios([]);
    setError("");

    if (!datasetId || !currentBusiness?.id) return;

    setIsLoadingColumns(true);

    try {
      const [columnResponse, recordsResponse] = await Promise.all([
        getDatasetColumns(currentBusiness.id, Number(datasetId)),
        getDatasetRecords(currentBusiness.id, Number(datasetId), 1, 100),
      ]);

      if (columnResponse.success) {
        setColumns(columnResponse.data || []);
      }

      if (recordsResponse.success && recordsResponse.data) {
        setRecords(recordsResponse.data.records || []);
      } else {
        setError("Could not load dataset records.");
      }
    } catch (err) {
      console.error("Dataset loading error:", err);
      setError("An error occurred while loading dataset records.");
    } finally {
      setIsLoadingColumns(false);
    }
  };

  // ---------- Actual Dataset Calculations ----------

  const datasetRows = records
    .map((record) => record?.data || record)
    .filter(Boolean);

  const completedOrders = datasetRows.filter((order) => {
    const status = getField(order, [
      "order_status",
      "status",
      "payment_status",
      "transaction_status",
    ]);

    const refunded = getField(order, [
      "refunded",
      "is_refunded",
      "refund_status",
    ]);

    const normalizedStatus = String(status || "").toLowerCase();
    const normalizedRefund = String(refunded || "").toLowerCase();

    const invalidStatuses = [
      "cancelled",
      "canceled",
      "failed",
      "pending",
      "refunded",
      "rejected",
    ];

    const isInvalidStatus =
      status !== undefined &&
      invalidStatuses.some((value) =>
        normalizedStatus.includes(value)
      );

    const isRefunded = [
      "yes",
      "true",
      "1",
      "refunded",
    ].includes(normalizedRefund);

    return !isInvalidStatus && !isRefunded;
  });

  const getOrderRevenue = (order) => {
    const amount = getField(order, [
      "total_amount_pkr",
      "total_amount",
      "grand_total",
      "order_total",
      "total_sales",
      "total_revenue",
      "revenue",
      "sales_amount",
      "subtotal_pkr",
      "subtotal",
      "amount",
    ]);

    if (amount !== undefined) {
      return toNumber(amount);
    }

    const unitPrice = getField(order, [
      "unit_price_pkr",
      "unit_price",
      "selling_price",
      "price",
    ]);

    const quantity = getField(order, [
      "quantity",
      "qty",
      "units",
    ]);

    return toNumber(unitPrice) * (toNumber(quantity) || 1);
  };

  const totalSales = completedOrders.reduce(
    (sum, order) => sum + getOrderRevenue(order),
    0
  );

  const totalDiscounts = completedOrders.reduce((sum, order) => {
    return (
      sum +
      toNumber(
        getField(order, [
          "discount_pkr",
          "discount",
          "discount_amount",
        ])
      )
    );
  }, 0);

  const averageOrderValue =
    completedOrders.length > 0
      ? totalSales / completedOrders.length
      : 0;

  const actualOrders = completedOrders.length;

  const actualProfit = totalSales - fixedCosts -
    totalSales * (variableCostPercent / 100);

  // ---------- Projected Business Performance ----------

  const projectedOrders = Math.max(
    0,
    Math.round(actualOrders * (1 + orderGrowth / 100))
  );

  const projectedAverageOrderValue =
    averageOrderValue * (1 + averageOrderChange / 100);

  const projectedRevenue =
    projectedOrders * projectedAverageOrderValue;

  const projectedVariableCosts =
    projectedRevenue * (variableCostPercent / 100);

  const projectedTotalCosts =
    projectedVariableCosts + fixedCosts;

  const projectedProfit =
    projectedRevenue - projectedTotalCosts;

  const projectedProfitMargin =
    projectedRevenue > 0
      ? (projectedProfit / projectedRevenue) * 100
      : 0;

  const breakEvenOrders =
    variableCostPercent < 100 &&
    projectedAverageOrderValue > 0
      ? Math.ceil(
          fixedCosts /
            (projectedAverageOrderValue *
              (1 - variableCostPercent / 100))
        )
      : 0;

  const breakEvenRevenue =
    breakEvenOrders * projectedAverageOrderValue;

  const selectedDatasetInfo = datasets.find(
    (dataset) => String(dataset.id) === String(selectedDataset)
  );

  // ---------- Save Scenario ----------

  const saveScenario = () => {
    if (!selectedDataset) return;

    const scenario = {
      id: Date.now(),
      name: `Scenario ${scenarios.length + 1}`,
      orderGrowth,
      averageOrderChange,
      variableCostPercent,
      fixedCosts,
      projectedOrders,
      projectedRevenue,
      projectedTotalCosts,
      projectedProfit,
      projectedProfitMargin,
      breakEvenOrders,
    };

    setScenarios((previous) => [...previous, scenario]);
  };

  const deleteScenario = (id) => {
    setScenarios((previous) =>
      previous.filter((scenario) => scenario.id !== id)
    );
  };

  // ---------- Reset Simulation ----------

  const resetSimulation = () => {
    setOrderGrowth(10);
    setAverageOrderChange(5);
    setVariableCostPercent(40);
    setFixedCosts(50000);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">

      {/* Page Header */}

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
            Business Simulator
          </h1>

          <p className="text-sm text-gray-500 mt-2">
            Explore business opportunities and forecast financial
            performance using your actual dataset.
          </p>
        </div>

        <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-lg text-sm font-medium">
          What-If Business Analysis
        </div>
      </div>

      {/* Dataset Selection */}

      <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-6 shadow-sm mb-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
            01
          </div>

          <div>
            <h2 className="font-semibold text-gray-900">
              Select Your Dataset
            </h2>

            <p className="text-xs text-gray-500">
              Choose a processed dataset for business simulation.
            </p>
          </div>
        </div>

        <div className="max-w-xl">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Available Datasets
          </label>

          <select
            value={selectedDataset}
            onChange={handleDatasetChange}
            disabled={isLoading || isLoadingColumns}
            className="w-full rounded-lg border border-gray-300 px-4 py-3 bg-white text-gray-700 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
          >
            <option value="">
              {isLoading ? "Loading datasets..." : "Choose a dataset"}
            </option>

            {datasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.dataset_title ||
                  dataset.file_name ||
                  `Dataset ${dataset.id}`}
              </option>
            ))}
          </select>

          {selectedDatasetInfo && (
            <p className="text-xs text-green-600 mt-2">
              Selected:{" "}
              {selectedDatasetInfo.dataset_title ||
                selectedDatasetInfo.file_name}
            </p>
          )}

          {isLoadingColumns && (
            <p className="text-sm text-indigo-600 mt-3">
              Loading dataset records and columns...
            </p>
          )}

          {columns.length > 0 && !isLoadingColumns && (
            <p className="text-sm text-green-600 mt-3">
              {columns.length} columns loaded successfully.
            </p>
          )}

          {error && (
            <p className="text-sm text-red-600 mt-3">
              {error}
            </p>
          )}

          {!isLoading && datasets.length === 0 && !error && (
            <p className="text-sm text-gray-500 mt-3">
              No completed and preprocessed datasets are available.
            </p>
          )}
        </div>
      </div>

      {/* Simulation Content */}

      {selectedDataset && !isLoadingColumns && (
        <>
          {/* Actual Business Performance */}

          <div className="mb-8">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                Actual Business Performance
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Calculated directly from your selected dataset.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Total Sales
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {formatPKR(totalSales)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Actual dataset revenue
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Completed Orders
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {actualOrders.toLocaleString("en-PK")}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Valid transactions
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Average Order Value
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {formatPKR(averageOrderValue)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Average revenue per order
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Total Discounts
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {formatPKR(totalDiscounts)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Discounts recorded in dataset
                </p>
              </div>

            </div>
          </div>

          {/* What-If Controls */}

          <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-7 shadow-sm mb-8">

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-7">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  What-If Scenario
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Adjust the assumptions to explore different business outcomes.
                </p>
              </div>

              <button
                onClick={resetSimulation}
                className="border border-gray-300 text-gray-600 hover:bg-gray-50 px-4 py-2 rounded-lg text-sm font-medium"
              >
                Reset Simulation
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8">

              {/* Order Growth */}

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="font-medium text-gray-700">
                    Order Growth
                  </label>

                  <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-sm font-semibold">
                    {orderGrowth}%
                  </span>
                </div>

                <input
                  type="range"
                  min="-50"
                  max="100"
                  step="5"
                  value={orderGrowth}
                  onChange={(e) =>
                    setOrderGrowth(Number(e.target.value))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />

                <div className="flex justify-between text-xs text-gray-400 mt-2">
                  <span>-50%</span>
                  <span>100%</span>
                </div>

                <p className="text-xs text-gray-500 mt-2">
                  Estimate how much your completed orders may increase or decrease.
                </p>
              </div>

              {/* Average Order Value Change */}

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="font-medium text-gray-700">
                    Average Order Value Change
                  </label>

                  <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-sm font-semibold">
                    {averageOrderChange}%
                  </span>
                </div>

                <input
                  type="range"
                  min="-50"
                  max="100"
                  step="5"
                  value={averageOrderChange}
                  onChange={(e) =>
                    setAverageOrderChange(Number(e.target.value))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />

                <div className="flex justify-between text-xs text-gray-400 mt-2">
                  <span>-50%</span>
                  <span>100%</span>
                </div>

                <p className="text-xs text-gray-500 mt-2">
                  Estimate the change in average revenue generated per order.
                </p>
              </div>

              {/* Variable Cost */}

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="font-medium text-gray-700">
                    Variable Cost Percentage
                  </label>

                  <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-sm font-semibold">
                    {variableCostPercent}%
                  </span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="90"
                  step="5"
                  value={variableCostPercent}
                  onChange={(e) =>
                    setVariableCostPercent(Number(e.target.value))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />

                <div className="flex justify-between text-xs text-gray-400 mt-2">
                  <span>0%</span>
                  <span>90%</span>
                </div>

                <p className="text-xs text-gray-500 mt-2">
                  Enter the estimated variable expenses as a percentage of revenue.
                </p>
              </div>

              {/* Fixed Costs */}

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="font-medium text-gray-700">
                    Fixed Costs
                  </label>

                  <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg text-sm font-semibold">
                    {formatPKR(fixedCosts)}
                  </span>
                </div>

                <input
                  type="number"
                  min="0"
                  step="5000"
                  value={fixedCosts}
                  onChange={(e) =>
                    setFixedCosts(
                      Math.max(0, Number(e.target.value) || 0)
                    )
                  }
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500 outline-none"
                />

                <p className="text-xs text-gray-500 mt-2">
                  Enter your estimated rent, salaries, utilities and other fixed expenses.
                </p>
              </div>

            </div>

            <div className="mt-7 pt-5 border-t border-gray-100 flex justify-end">
              <button
                onClick={saveScenario}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-medium text-sm shadow-sm"
              >
                + Save Current Scenario
              </button>
            </div>

          </div>

          {/* Projected Results */}

          <div className="mb-8">

            <div className="mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                Projected Business Performance
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Estimated results based on your selected simulation assumptions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Projected Revenue
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {formatPKR(projectedRevenue)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Estimated total sales
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Projected Total Costs
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-3">
                  {formatPKR(projectedTotalCosts)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Variable + fixed costs
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Projected Net Profit
                </p>

                <h3
                  className={`text-2xl font-bold mt-3 ${
                    projectedProfit >= 0
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {formatPKR(projectedProfit)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Revenue minus estimated costs
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <p className="text-sm text-gray-500">
                  Profit Margin
                </p>

                <h3
                  className={`text-2xl font-bold mt-3 ${
                    projectedProfitMargin >= 0
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                >
                  {formatPercent(projectedProfitMargin)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Estimated profit as a percentage of revenue
                </p>
              </div>

            </div>
          </div>

          {/* Break-Even Analysis */}

          <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-7 shadow-sm mb-8">

            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                Break-Even Analysis
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Understand the minimum orders required to cover your estimated costs.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

              <div className="bg-gray-50 rounded-xl p-5">
                <p className="text-sm text-gray-500">
                  Break-Even Orders
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-2">
                  {breakEvenOrders.toLocaleString("en-PK")}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Minimum orders to cover estimated fixed costs
                </p>
              </div>

              <div className="bg-gray-50 rounded-xl p-5">
                <p className="text-sm text-gray-500">
                  Break-Even Revenue
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-2">
                  {formatPKR(breakEvenRevenue)}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Revenue needed to reach break-even
                </p>
              </div>

              <div className="bg-gray-50 rounded-xl p-5">
                <p className="text-sm text-gray-500">
                  Projected Orders
                </p>

                <h3 className="text-2xl font-bold text-gray-900 mt-2">
                  {projectedOrders.toLocaleString("en-PK")}
                </h3>

                <p className="text-xs text-gray-400 mt-2">
                  Orders expected under this scenario
                </p>
              </div>

            </div>

            {projectedOrders >= breakEvenOrders &&
              breakEvenOrders > 0 && (
                <div className="mt-5 bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-green-700 font-medium">
                    Your projected orders are above the break-even point.
                  </p>
                </div>
              )}

            {projectedOrders < breakEvenOrders &&
              breakEvenOrders > 0 && (
                <div className="mt-5 bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm text-amber-700 font-medium">
                    Your projected orders are below the break-even point. Consider improving sales or reducing costs.
                  </p>
                </div>
              )}

          </div>

          {/* Scenario Comparison */}

          <div className="bg-white border border-gray-200 rounded-xl p-5 md:p-7 shadow-sm mb-8">

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Saved Scenarios
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Compare different business strategies and their projected results.
                </p>
              </div>

              <span className="text-sm text-gray-500">
                {scenarios.length} scenario(s) saved
              </span>
            </div>

            {scenarios.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                <h3 className="font-semibold text-gray-700">
                  No scenarios saved yet
                </h3>

                <p className="text-sm text-gray-500 mt-2">
                  Adjust the simulation controls and save a scenario to compare business outcomes.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500">
                      <th className="py-3 px-3 font-medium">Scenario</th>
                      <th className="py-3 px-3 font-medium">Order Growth</th>
                      <th className="py-3 px-3 font-medium">Revenue</th>
                      <th className="py-3 px-3 font-medium">Total Costs</th>
                      <th className="py-3 px-3 font-medium">Net Profit</th>
                      <th className="py-3 px-3 font-medium">Margin</th>
                      <th className="py-3 px-3 font-medium">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {scenarios.map((scenario) => (
                      <tr
                        key={scenario.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="py-4 px-3 font-semibold text-gray-800">
                          {scenario.name}
                        </td>

                        <td className="py-4 px-3">
                          {scenario.orderGrowth}%
                        </td>

                        <td className="py-4 px-3">
                          {formatPKR(scenario.projectedRevenue)}
                        </td>

                        <td className="py-4 px-3">
                          {formatPKR(scenario.projectedTotalCosts)}
                        </td>

                        <td
                          className={`py-4 px-3 font-semibold ${
                            scenario.projectedProfit >= 0
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        >
                          {formatPKR(scenario.projectedProfit)}
                        </td>

                        <td className="py-4 px-3">
                          {formatPercent(scenario.projectedProfitMargin)}
                        </td>

                        <td className="py-4 px-3">
                          <button
                            onClick={() => deleteScenario(scenario.id)}
                            className="text-red-600 hover:text-red-800 font-medium"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>

          {/* Assumptions Notice */}

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 mb-6">
            <h3 className="font-semibold text-blue-900">
              Important: Simulation Assumptions
            </h3>

            <p className="text-sm text-blue-800 mt-2 leading-6">
              Actual sales and order counts are calculated from your selected dataset.
              Variable cost percentage and fixed costs are editable business assumptions,
              not actual expenses retrieved from the dataset. Projected results are estimates,
              not guaranteed future performance.
            </p>
          </div>

        </>
      )}

      {/* Empty State */}

      {!selectedDataset && !isLoading && (
        <div className="bg-white border border-dashed border-gray-300 rounded-xl p-12 text-center">
          <h2 className="text-lg font-semibold text-gray-800">
            Ready to simulate your business?
          </h2>

          <p className="text-sm text-gray-500 mt-2 max-w-lg mx-auto">
            Select a completed dataset above. Your actual business metrics and
            interactive what-if simulation will appear here.
          </p>
        </div>
      )}

    </div>
  );
}
