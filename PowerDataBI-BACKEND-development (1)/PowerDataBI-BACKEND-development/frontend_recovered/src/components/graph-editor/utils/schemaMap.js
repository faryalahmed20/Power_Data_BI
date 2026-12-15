/**
 * Schema Map for Vega-Lite Properties
 * Maps technical JSON keys to user-friendly labels and input types.
 */

export const VEGA_SCHEMA = {
  // Top Level
  "title": { type: "text", label: "Chart Title", section: "General" },
  "description": { type: "text", label: "Description", section: "General" },
  "width": { type: "number", label: "Width", section: "Dimensions", min: 100, max: 2000, step: 10 },
  "height": { type: "number", label: "Height", section: "Dimensions", min: 100, max: 2000, step: 10 },
  "background": { type: "color", label: "Background Color", section: "Styling" },

  // Mark Properties
  "mark.type": { 
    type: "select", 
    label: "Chart Type", 
    options: ["bar", "line", "point", "area", "circle", "square", "rect", "rule", "text", "tick", "arc"],
    section: "Mark"
  },
  "mark.color": { type: "color", label: "Mark Color", section: "Mark" },
  "mark.opacity": { type: "number", label: "Opacity", min: 0, max: 1, step: 0.1, section: "Mark" },
  "mark.cornerRadius": { type: "number", label: "Corner Radius", section: "Mark" },
  "mark.interpolate": { 
    type: "select", 
    label: "Line Interpolation", 
    options: ["linear", "monotone", "basis", "step", "step-after", "step-before"],
    section: "Mark"
  },
  "mark.point": { type: "boolean", label: "Show Points", section: "Mark" },
  "mark.innerRadius": { type: "number", label: "Inner Radius (Donut)", section: "Mark" },
  
  // Encoding Channels (Generic mapping)
  "encoding.x.title": { type: "text", label: "X Axis Title", section: "X Axis" },
  "encoding.y.title": { type: "text", label: "Y Axis Title", section: "Y Axis" },
  "encoding.color.title": { type: "text", label: "Legend Title", section: "Legend" },
  
  // Axis Specifics
  "axis.grid": { type: "boolean", label: "Show Grid", section: "Axis" },
  "axis.ticks": { type: "boolean", label: "Show Ticks", section: "Axis" },
  "axis.labels": { type: "boolean", label: "Show Labels", section: "Axis" },
  "axis.labelAngle": { type: "number", label: "Label Angle", section: "Axis" },
  "axis.titlePadding": { type: "number", label: "Title Padding", section: "Axis" },
  
  // Legend Specifics
  "legend.orient": { 
    type: "select", 
    label: "Position", 
    options: ["left", "right", "top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right", "none"],
    section: "Legend"
  },
  
  // Common Aggregations
  "aggregate": {
    type: "select",
    label: "Aggregation",
    options: ["sum", "mean", "median", "min", "max", "count", "distinct"],
    section: "Data"
  },
  
  // Field Types
  "type": {
    type: "select",
    label: "Data Type",
    options: ["quantitative", "nominal", "ordinal", "temporal"],
    section: "Data"
  }
};

/**
 * Helper to get config for a specific path
 */
export function getFieldConfig(path) {
  // 1. Direct match
  if (VEGA_SCHEMA[path]) return VEGA_SCHEMA[path];

  // 2. Suffix match (e.g., "encoding.x.axis.title" -> matches "title" or "axis.title")
  const parts = path.split('.');
  const lastPart = parts[parts.length - 1];
  const lastTwoParts = parts.slice(-2).join('.');

  if (VEGA_SCHEMA[lastTwoParts]) return VEGA_SCHEMA[lastTwoParts];
  if (VEGA_SCHEMA[lastPart]) return VEGA_SCHEMA[lastPart];

  // 3. Fallback based on value type (handled by component)
  return null;
}
