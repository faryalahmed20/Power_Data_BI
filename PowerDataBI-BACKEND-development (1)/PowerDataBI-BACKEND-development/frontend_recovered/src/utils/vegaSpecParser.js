import apiClient from "./apiClient";

/**
 * Extract editable properties from a Vega-Lite spec
 */
export function parseSpec(spec) {
  if (!spec) return null;

  return {
    mark: spec.mark?.type || spec.mark || "bar",
    encoding: spec.encoding || {},
    title: spec.title || "",
    width: spec.width,
    height: spec.height,
    data: spec.data,
  };
}

/**
 * Get available data fields from spec
 */
export function getDataFields(spec) {
  if (!spec?.data?.values || !Array.isArray(spec.data.values) || spec.data.values.length === 0) {
    return [];
  }

  // Get keys from first data object
  const firstRow = spec.data.values[0];
  return Object.keys(firstRow);
}

/**
 * Get mark type from spec
 */
export function getMarkType(spec) {
  if (!spec) return "bar";
  return spec.mark?.type || spec.mark || "bar";
}

/**
 * Get encoding for a channel (x, y, color, etc.)
 */
export function getEncoding(spec, channel) {
  return spec?.encoding?.[channel] || {};
}

/**
 * Fetches a data URL via apiClient (uses configured base URL + auth interceptor).
 * Accepts bare arrays, { data: [] }, or { values: [] } response shapes.
 *
 * apiClient's baseURL is http://localhost:8000/api, so relative URLs from the
 * server that start with /api/ would double-up. Strip the /api prefix so
 * axios resolves them correctly against the baseURL.
 */
async function fetchDataUrl(url) {
  // Only strip for relative URLs — absolute URLs are passed as-is to axios.
  const resolvedUrl = url.startsWith("http")
    ? url
    : url.replace(/^\/api\//, "/");
  const response = await apiClient.get(resolvedUrl);
  const json = response.data;
  return Array.isArray(json) ? json : (json.data ?? json.values ?? json);
}

/**
 * Resolves any `data.url` references in a Vega-Lite spec by fetching the data
 * via apiClient (correct base URL + Bearer token) and replacing them with
 * inline `data.values`.
 *
 * Handles: top-level, layer, concat, hconcat, vconcat specs.
 */
export async function resolveVegaDataUrls(spec) {
  if (!spec || typeof spec !== "object") return spec;

  const resolveDataRef = async (dataRef) => {
    if (!dataRef?.url) return dataRef;
    try {
      const values = await fetchDataUrl(dataRef.url);
      return { values };
    } catch (err) {
      console.error("resolveVegaDataUrls: failed to fetch", dataRef.url, err);
      return dataRef; // fall back so vega-embed can try
    }
  };

  const resolveView = async (view) => {
    if (!view || typeof view !== "object") return view;
    let out = { ...view };
    if (out.data?.url) out = { ...out, data: await resolveDataRef(out.data) };
    for (const key of ["layer", "concat", "hconcat", "vconcat"]) {
      if (Array.isArray(out[key])) {
        out = { ...out, [key]: await Promise.all(out[key].map(resolveView)) };
      }
    }
    return out;
  };

  return resolveView(spec);
}

/**
 * Basic Vega-Lite spec validation
 */
export function validateSpec(spec) {
  try {
    if (!spec) return { valid: false, error: "Spec is empty" };
    if (!spec.mark) return { valid: false, error: "Mark type is required" };
    if (!spec.data) return { valid: false, error: "Data is required" };
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}
