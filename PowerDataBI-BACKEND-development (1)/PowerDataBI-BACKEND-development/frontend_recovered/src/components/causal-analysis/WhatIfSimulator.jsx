import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, AlertCircle, Info } from "lucide-react";
import {
  runWhatIfAnalysis,
  formatValue,
  getStrengthConfig,
} from "../../utils/causalAnalysisService";

export default function WhatIfSimulator({ relationship, onClose }) {
  const [sliderValue, setSliderValue] = useState(relationship.cause.currentValue);
  const [prediction, setPrediction] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const { cause, effect, relationship: rel } = relationship;

  // Calculate prediction when slider changes
  useEffect(() => {
    const calculatePrediction = async () => {
      if (sliderValue === cause.currentValue) {
        setPrediction(null);
        return;
      }

      setIsCalculating(true);
      try {
        const result = await runWhatIfAnalysis(relationship.id, sliderValue);
        setPrediction(result);
      } catch (error) {
        console.error("Prediction failed:", error);
      } finally {
        setIsCalculating(false);
      }
    };

    const debounce = setTimeout(calculatePrediction, 500);
    return () => clearTimeout(debounce);
  }, [sliderValue, relationship.id, cause.currentValue]);

  const strengthConfig = getStrengthConfig(rel.strength);
  const changePercent = ((sliderValue - cause.currentValue) / cause.currentValue) * 100;
  const isIncrease = sliderValue > cause.currentValue;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-lg font-semibold" style={{ color: "#2D2D7E" }}>
            What-If Simulator
          </h3>
          <div
            className="px-2 py-1 rounded text-xs font-medium"
            style={{
              backgroundColor: `${strengthConfig.color}20`,
              color: strengthConfig.color,
            }}
          >
            {strengthConfig.label} Relationship
          </div>
        </div>
        <p className="text-sm text-gray-600">{relationship.description}</p>
      </div>

      {/* Cause Variable */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700">
            Adjust {cause.metric}
          </label>
          <div className="text-right">
            <div className="text-lg font-semibold" style={{ color: "#2D2D7E" }}>
              {formatValue(sliderValue, cause.unit)}
            </div>
            {changePercent !== 0 && (
              <div
                className="text-xs font-medium flex items-center gap-1 justify-end"
                style={{
                  color: isIncrease ? "#10B981" : "#EF4444",
                }}
              >
                {isIncrease ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {Math.abs(changePercent).toFixed(1)}%
              </div>
            )}
          </div>
        </div>

        {/* Slider */}
        <input
          type="range"
          min={cause.min}
          max={cause.max}
          step={cause.step}
          value={sliderValue}
          onChange={(e) => setSliderValue(Number(e.target.value))}
          className="w-full h-2 rounded-lg appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, #2D2D7E 0%, #2D2D7E ${
              ((sliderValue - cause.min) / (cause.max - cause.min)) * 100
            }%, #E5E7EB ${
              ((sliderValue - cause.min) / (cause.max - cause.min)) * 100
            }%, #E5E7EB 100%)`,
          }}
        />

        {/* Min/Max Labels */}
        <div className="flex justify-between mt-1">
          <span className="text-xs text-gray-500">
            {formatValue(cause.min, cause.unit)}
          </span>
          <span className="text-xs text-gray-500">
            {formatValue(cause.max, cause.unit)}
          </span>
        </div>
      </div>

      {/* Prediction Result */}
      {isCalculating ? (
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <div className="inline-block w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mb-2"></div>
          <p className="text-sm text-gray-600">Calculating impact...</p>
        </div>
      ) : prediction ? (
        <div
          className="rounded-lg p-4 border-2"
          style={{
            backgroundColor: "#E8F4F8",
            borderColor: "#1EA7DE",
          }}
        >
          <div className="flex items-start gap-3 mb-3">
            <Info className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#1EA7DE" }} />
            <div className="flex-1">
              <h4 className="font-semibold text-sm mb-1" style={{ color: "#2D2D7E" }}>
                Predicted Impact on {effect.metric}
              </h4>
              <p className="text-xs text-gray-600">
                Based on {(rel.confidence * 100).toFixed(0)}% confidence level
              </p>
            </div>
          </div>

          {/* Current vs Predicted */}
          <div className="grid grid-cols-2 gap-4 mb-3">
            <div>
              <p className="text-xs text-gray-600 mb-1">Current Value</p>
              <p className="text-lg font-semibold" style={{ color: "#6B7280" }}>
                {formatValue(effect.currentValue, effect.unit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600 mb-1">Predicted Value</p>
              <p className="text-lg font-semibold" style={{ color: "#2D2D7E" }}>
                {formatValue(prediction.output.predictedValue, effect.unit)}
              </p>
            </div>
          </div>

          {/* Change */}
          <div className="pt-3 border-t border-blue-200">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Expected Change:</span>
              <div className="text-right">
                <div
                  className="text-lg font-bold flex items-center gap-1 justify-end"
                  style={{
                    color: prediction.output.change > 0 ? "#10B981" : "#EF4444",
                  }}
                >
                  {prediction.output.change > 0 ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                  {prediction.output.changePercent}%
                </div>
                <div className="text-xs text-gray-600">
                  {formatValue(Math.abs(prediction.output.change), effect.unit)}
                </div>
              </div>
            </div>
          </div>

          {/* Confidence Interval */}
          <div className="mt-3 pt-3 border-t border-blue-200">
            <p className="text-xs text-gray-600 mb-2">Confidence Interval (90%):</p>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-700">
                {formatValue(prediction.output.confidenceInterval.lower, effect.unit)}
              </span>
              <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    background: "linear-gradient(to right, #10B981, #3B82F6, #8B5CF6)",
                    width: "100%",
                  }}
                ></div>
              </div>
              <span className="text-gray-700">
                {formatValue(prediction.output.confidenceInterval.upper, effect.unit)}
              </span>
            </div>
          </div>

          {/* Lag Warning */}
          {rel.lag > 0 && (
            <div className="mt-3 flex items-start gap-2 text-xs text-amber-700 bg-amber-50 p-2 rounded">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <p>
                Note: This effect typically appears after {rel.lag}{" "}
                {rel.lag === 1 ? "week" : "weeks"}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <Info className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-600">
            Adjust the slider to see predicted impact
          </p>
        </div>
      )}

      {/* Reset Button */}
      <div className="mt-4 flex gap-2">
        <button
          onClick={() => setSliderValue(cause.currentValue)}
          disabled={sliderValue === cause.currentValue}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Reset to Current
        </button>
        {onClose && (
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            Done
          </button>
        )}
      </div>
    </div>
  );
}
