/**
 * Safe deep get/set utilities for JSON objects
 */

export function get(obj, path, defaultValue = undefined) {
  const travel = (regexp) =>
    String.prototype.split
      .call(path, regexp)
      .filter(Boolean)
      .reduce((res, key) => (res !== null && res !== undefined ? res[key] : res), obj);
  
  const result = travel(/[,[\]]+?/) || travel(/[,[\].]+?/);
  return result === undefined || result === obj ? defaultValue : result;
}

export function set(obj, path, value) {
  if (Object(obj) !== obj) return obj; // When obj is not an object
  
  // Clone the object to avoid mutation
  const res = Array.isArray(obj) ? [...obj] : { ...obj };
  
  const keys = Array.isArray(path) ? path : path.match(/([^[.\]])+/g);
  const lastKey = keys.pop();
  
  let pointer = res;
  
  for (const key of keys) {
    if (pointer[key] === undefined) {
      pointer[key] = {};
    } else {
      pointer[key] = Array.isArray(pointer[key]) 
        ? [...pointer[key]] 
        : { ...pointer[key] };
    }
    pointer = pointer[key];
  }
  
  pointer[lastKey] = value;
  return res;
}

/**
 * Flattens a nested object into dot-notation keys
 * Used for analyzing the spec structure
 */
export function flatten(obj, prefix = '', res = {}) {
  for (const key in obj) {
    const value = obj[key];
    const newKey = prefix ? `${prefix}.${key}` : key;
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      flatten(value, newKey, res);
    } else {
      res[newKey] = value;
    }
  }
  return res;
}
