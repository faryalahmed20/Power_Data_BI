/**
 * Service for causal analysis and what-if simulations
 */

import { mockCausalRelationships, mockScenarios } from "../data/mockCausalData";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calculate predicted effect based on cause value change
 * @param {Object} relationship - Causal relationship object
 * @param {number} newCauseValue - New value for the cause variable
 * @returns {Object} Prediction result
 */
export function calculateEffect(relationship, newCauseValue) {
  const { cause, effect, relationship: rel } = relationship;
  
  const causeChange = newCauseValue - cause.currentValue;
  const effectChange = causeChange * rel.coefficient;
  const predictedEffect = effect.currentValue + effectChange;

  // Calculate confidence interval (±10% of predicted change)
  const margin = Math.abs(effectChange * 0.1);
  
  return {
    predictedValue: Math.round(predictedEffect),
    change: effectChange,
    changePercent: ((effectChange / effect.currentValue) * 100).toFixed(1),
    confidenceInterval: {
      lower: Math.round(predictedEffect - margin),
      upper: Math.round(predictedEffect + margin),
    },
    confidence: rel.confidence,
  };
}

/**
 * Run what-if analysis
 * @param {string} relationshipId - ID of causal relationship
 * @param {number} newValue - New value to simulate
 * @returns {Promise<Object>} Analysis result
 */
export async function runWhatIfAnalysis(relationshipId, newValue) {
  await delay(800); // Simulate processing

  const relationship = mockCausalRelationships.find((r) => r.id === relationshipId);
  
  if (!relationship) {
    throw new Error("Relationship not found");
  }

  const prediction = calculateEffect(relationship, newValue);

  return {
    success: true,
    relationshipId,
    input: {
      metric: relationship.cause.metric,
      originalValue: relationship.cause.currentValue,
      newValue,
      change: newValue - relationship.cause.currentValue,
    },
    output: {
      metric: relationship.effect.metric,
      originalValue: relationship.effect.currentValue,
      ...prediction,
    },
    relationship: {
      type: relationship.relationship.type,
      strength: relationship.relationship.strength,
      lag: relationship.relationship.lag,
    },
    timestamp: new Date().toISOString(),
  };
}

/**
 * Compare multiple scenarios
 * @param {Array} scenarios - Array of scenario configurations
 * @returns {Promise<Object>} Comparison result
 */
export async function compareScenarios(scenarios) {
  await delay(1200);

  const results = scenarios.map((scenario) => {
    const relationship = mockCausalRelationships.find(
      (r) => r.id === scenario.relationshipId
    );
    
    if (!relationship) return null;

    const prediction = calculateEffect(relationship, scenario.value);

    return {
      scenarioName: scenario.name,
      input: scenario.value,
      output: prediction.predictedValue,
      change: prediction.change,
      changePercent: prediction.changePercent,
    };
  }).filter(Boolean);

  return {
    success: true,
    scenarios: results,
    comparedAt: new Date().toISOString(),
  };
}

/**
 * Apply predefined scenario
 * @param {string} scenarioId - ID of predefined scenario
 * @returns {Promise<Object>} Scenario application result
 */
export async function applyScenario(scenarioId) {
  await delay(1000);

  const scenario = mockScenarios.find((s) => s.id === scenarioId);
  
  if (!scenario) {
    throw new Error("Scenario not found");
  }

  const results = scenario.changes.map((change) => {
    const relationship = mockCausalRelationships.find(
      (r) => r.id === change.causalId
    );
    
    if (!relationship) return null;

    const prediction = calculateEffect(relationship, change.newValue);

    return {
      cause: relationship.cause.metric,
      effect: relationship.effect.metric,
      newCauseValue: change.newValue,
      ...prediction,
    };
  }).filter(Boolean);

  return {
    success: true,
    scenario: {
      id: scenario.id,
      name: scenario.name,
      description: scenario.description,
    },
    results,
    expectedImpact: scenario.expectedImpact,
    appliedAt: new Date().toISOString(),
  };
}

/**
 * Get sensitivity analysis
 * @param {string} relationshipId - ID of causal relationship
 * @param {number} steps - Number of steps to analyze
 * @returns {Promise<Object>} Sensitivity analysis result
 */
export async function getSensitivityAnalysis(relationshipId, steps = 10) {
  await delay(600);

  const relationship = mockCausalRelationships.find((r) => r.id === relationshipId);
  
  if (!relationship) {
    throw new Error("Relationship not found");
  }

  const { cause } = relationship;
  const range = cause.max - cause.min;
  const stepSize = range / (steps - 1);

  const dataPoints = [];
  for (let i = 0; i < steps; i++) {
    const value = cause.min + (stepSize * i);
    const prediction = calculateEffect(relationship, value);
    
    dataPoints.push({
      causeValue: Math.round(value),
      effectValue: prediction.predictedValue,
      changePercent: prediction.changePercent,
    });
  }

  return {
    success: true,
    relationshipId,
    causemetric: cause.metric,
    effectMetric: relationship.effect.metric,
    dataPoints,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Get relationship strength indicator
 * @param {number} strength - Strength value (0-1)
 * @returns {Object} Strength configuration
 */
export function getStrengthConfig(strength) {
  if (strength >= 0.8) {
    return {
      label: "Very Strong",
      color: "#10B981",
      description: "Highly reliable relationship",
    };
  } else if (strength >= 0.6) {
    return {
      label: "Strong",
      color: "#3B82F6",
      description: "Reliable relationship",
    };
  } else if (strength >= 0.4) {
    return {
      label: "Moderate",
      color: "#F59E0B",
      description: "Moderate reliability",
    };
  } else {
    return {
      label: "Weak",
      color: "#EF4444",
      description: "Low reliability",
    };
  }
}

/**
 * Format number with units
 * @param {number} value - Value to format
 * @param {string} unit - Unit symbol
 * @returns {string} Formatted string
 */
export function formatValue(value, unit) {
  if (unit === "$") {
    return `$${value.toLocaleString()}`;
  } else if (unit === "%") {
    return `${value}%`;
  } else if (unit === "units") {
    return `${value.toLocaleString()} units`;
  } else if (unit === "employees") {
    return `${value} ${value === 1 ? 'employee' : 'employees'}`;
  } else if (unit === "times/year") {
    return `${value}x per year`;
  }
  return `${value} ${unit}`;
}
