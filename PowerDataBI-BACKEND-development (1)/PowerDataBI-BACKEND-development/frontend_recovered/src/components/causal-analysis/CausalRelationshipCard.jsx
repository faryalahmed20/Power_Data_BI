import { useState } from "react";
import { ChevronDown, ChevronUp, Play, TrendingUp, TrendingDown } from "lucide-react";
import WhatIfSimulator from "./WhatIfSimulator";
import { getStrengthConfig, formatValue } from "../../utils/causalAnalysisService";

export default function CausalRelationshipCard({ relationship }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);

  const { cause, effect, relationship: rel } = relationship;
  const strengthConfig = getStrengthConfig(rel.strength);
  const isPositive = rel.type === "positive";

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: isPositive ? "#ECFDF5" : "#FEF2F2",
              }}
            >
              {isPositive ? (
                <TrendingUp className="w-4 h-4 text-green-600" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-600" />
              )}
            </div>
            <div>
              <h4 className="font-semibold text-sm" style={{ color: "#2D2D7E" }}>
                {cause.metric} → {effect.metric}
              </h4>
              <p className="text-xs text-gray-500">
                {isPositive ? "Positive" : "Negative"} Correlation
              </p>
            </div>
          </div>
          <p className="text-sm text-gray-700">{relationship.description}</p>
        </div>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-1 hover:bg-gray-100 rounded transition-colors flex-shrink-0"
        >
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-600" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-600" />
          )}
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-3 mb-3">
        <div>
          <p className="text-xs text-gray-600 mb-1">Strength</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${rel.strength * 100}%`,
                  backgroundColor: strengthConfig.color,
                }}
              ></div>
            </div>
            <span
              className="text-xs font-medium"
              style={{ color: strengthConfig.color }}
            >
              {(rel.strength * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-600 mb-1">Confidence</p>
          <p className="text-sm font-semibold" style={{ color: "#2D2D7E" }}>
            {(rel.confidence * 100).toFixed(0)}%
          </p>
        </div>

        <div>
          <p className="text-xs text-gray-600 mb-1">Time Lag</p>
          <p className="text-sm font-semibold" style={{ color: "#2D2D7E" }}>
            {rel.lag === 0 ? "Immediate" : `${rel.lag}w`}
          </p>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="pt-3 border-t border-gray-200 space-y-3">
          {/* Current Values */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">{cause.metric}</p>
              <p className="text-lg font-semibold" style={{ color: "#2D2D7E" }}>
                {formatValue(cause.currentValue, cause.unit)}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">{effect.metric}</p>
              <p className="text-lg font-semibold" style={{ color: "#2D2D7E" }}>
                {formatValue(effect.currentValue, effect.unit)}
              </p>
            </div>
          </div>

          {/* Impact Coefficient */}
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-xs text-gray-600 mb-1">Impact Coefficient</p>
            <p className="text-sm text-gray-700">
              Every {formatValue(1, cause.unit)} change in {cause.metric} leads to{" "}
              <span className="font-semibold" style={{ color: "#2D2D7E" }}>
                {formatValue(Math.abs(rel.coefficient), effect.unit)}
              </span>{" "}
              {isPositive ? "increase" : "decrease"} in {effect.metric}
            </p>
          </div>

          {/* Simulator Toggle */}
          {!showSimulator ? (
            <button
              onClick={() => setShowSimulator(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:shadow-md"
              style={{ backgroundColor: "#2D2D7E" }}
            >
              <Play className="w-4 h-4" />
              Run What-If Analysis
            </button>
          ) : (
            <div className="mt-3">
              <WhatIfSimulator
                relationship={relationship}
                onClose={() => setShowSimulator(false)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
