/**
 * Update spec with new mark type
 */
export function updateMarkType(spec, markType) {
  return {
    ...spec,
    mark: markType,
  };
}

/**
 * Update encoding for a specific channel
 */
export function updateEncoding(spec, channel, encoding) {
  return {
    ...spec,
    encoding: {
      ...spec.encoding,
      [channel]: encoding,
    },
  };
}

/**
 * Update spec color
 */
export function updateColor(spec, color) {
  return {
    ...spec,
    mark: {
      ...(typeof spec.mark === "object" ? spec.mark : { type: spec.mark }),
      color: color,
    },
  };
}

/**
 * Update spec opacity
 */
export function updateOpacity(spec, opacity) {
  return {
    ...spec,
    mark: {
      ...(typeof spec.mark === "object" ? spec.mark : { type: spec.mark }),
      opacity: opacity,
    },
  };
}

/**
 * Update spec title
 */
export function updateTitle(spec, title) {
  return {
    ...spec,
    title: title,
  };
}

/**
 * Deep merge spec changes
 */
export function mergeSpecChanges(spec, path, value) {
  const keys = path.split(".");
  const result = { ...spec };
  let current = result;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    current[key] = { ...current[key] };
    current = current[key];
  }

  current[keys[keys.length - 1]] = value;
  return result;
}

/**
 * Reset spec to original
 */
export function resetSpec(originalSpec) {
  return JSON.parse(JSON.stringify(originalSpec));
}
