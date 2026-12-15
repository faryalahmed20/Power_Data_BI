export const expenseDonutSpec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  autosize: { type: "fit", contains: "padding" },
  data: { name: "table" },
  mark: { type: "arc", innerRadius: 70, outerRadius: 110, stroke: null },
  height: 300,
  width: "container",
  encoding: {
    theta: { field: "value", type: "quantitative" },
    color: {
      field: "name",
      type: "nominal",
      legend: { 
        orient: "top", 
        title: null,
        direction: "vertical"
      },
      scale: { range: ["#0066FF", "#C742F5", "#00D9FF", "#E8E8E8"] }
    },
    tooltip: [{ field: "name" }, { field: "value", type: "quantitative", title: "Share (%)" }]
  },
  view: { stroke: null },
  padding: 10
};

export const salesBarSpec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  autosize: { type: "fit", contains: "padding" },
  data: { name: "table" },
  height: 250,
  width: "container",
  transform: [{ calculate: "datum.sales/1000", as: "salesK" }],
  mark: { type: "bar", cornerRadiusTopLeft: 8, cornerRadiusTopRight: 8, width: { band: 0.6 } },
  encoding: {
    x: { field: "location", type: "nominal", axis: { labelAngle: 40, labelLimit: 120, title: null } },
    y: { field: "salesK", type: "quantitative", axis: { title: "Sales (K)" } },
    color: { value: "#0066FF" },
    tooltip: [{ field: "location" }, { field: "salesK", type: "quantitative", title: "Sales (K)" }]
  },
  view: { stroke: null },
  padding: 5
};

export const monthlyGroupedSpec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  autosize: { type: "fit", contains: "padding" },
  data: { name: "table" },
  height: 220,
  width: "container",
  mark: { type: "bar", cornerRadiusTopLeft: 6, cornerRadiusTopRight: 6 },
  encoding: {
    x: { 
      field: "month", 
      type: "nominal", 
      axis: { title: null },
      sort: ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sep", "Oct", "Nov", "Dec"]
    },
    y: { field: "value", type: "quantitative", axis: { title: "Amount (K)" } },
    xOffset: { field: "series" },
    color: {
      field: "series",
      type: "nominal",
      legend: { orient: "top", title: null },
      scale: { range: ["#0066FF", "#00D9FF"] }
    },
    tooltip: [{ field: "month" }, { field: "series" }, { field: "value", type: "quantitative", title: "Amount (K)" }]
  },
  view: { stroke: null },
  padding: 10
};

export const loyaltyLineSpec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  autosize: { type: "fit", contains: "padding" },
  data: { name: "table" },
  height: 220,
  width: "container",
  mark: { type: "line", interpolate: "monotone", point: false, strokeWidth: 2 },
  encoding: {
    x: { 
      field: "month", 
      type: "nominal", 
      axis: { title: null },
      sort: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    },
    y: { field: "value", type: "quantitative", axis: { title: "Members" } },
    color: { value: "#FF6B6B" },
    tooltip: [{ field: "month" }, { field: "value", type: "quantitative", title: "Members" }]
  },
  view: { stroke: null },
  padding: 10
};
