import { useState } from "react";
import { 
  TrendingUp, 
  AlertTriangle, 
  BarChart3, 
  Sparkles, 
  ChevronDown, 
  ChevronUp,
  ExternalLink,
  Download,
  CheckCircle2
} from "lucide-react";
import { getSeverityConfig, getTypeConfig } from "../../utils/insightsService";

const iconMap = {
  TrendingUp,
  AlertTriangle,
  BarChart3,
  Sparkles,
};

export default function InsightCard({ insight, onAction }) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const severityConfig = getSeverityConfig(insight.severity);
  const typeConfig = getTypeConfig(insight.type);
  
  const TypeIcon = iconMap[typeConfig.icon] || TrendingUp;
  
  const handleAction = (action) => {
    if (onAction) {
      onAction(insight, action);
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "Just now";
    // Handle non-date strings like "just now"
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return timestamp;

    const now = new Date();
    const diffMs = now - date;
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div
      className="rounded-lg border p-4 transition-all hover:shadow-md"
      style={{
        backgroundColor: severityConfig.bgColor,
        borderColor: severityConfig.borderColor,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 flex-1">
          {/* Icon */}
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: `${typeConfig.color}20` }}
          >
            <TypeIcon className="w-5 h-5" style={{ color: typeConfig.color }} />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${typeConfig.color}20`,
                  color: typeConfig.color,
                }}
              >
                {typeConfig.label}
              </span>
              <span className="text-xs text-gray-500">
                {formatTimestamp(insight.timestamp)}
              </span>
            </div>
            <h4 className="font-semibold text-sm mb-1" style={{ color: "#2D2D7E" }}>
              {insight.title}
            </h4>
            <p className="text-sm text-gray-700 leading-relaxed">
              {insight.description}
            </p>
          </div>
        </div>

        {/* Expand/Collapse Button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="p-1 hover:bg-white/50 rounded transition-colors flex-shrink-0"
          aria-label={isExpanded ? "Collapse" : "Expand"}
        >
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-600" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-600" />
          )}
        </button>
      </div>

      {/* Expanded Details */}
      {isExpanded && insight.details && (
        <div className="mt-4 pt-4 border-t" style={{ borderColor: severityConfig.borderColor }}>
          <div className="space-y-3">
            {/* Metric Details */}
            {insight.details.metric && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Metric:</span>
                <span className="font-medium" style={{ color: "#2D2D7E" }}>
                  {insight.details.metric}
                </span>
              </div>
            )}

            {/* Change/Value */}
            {insight.details.change && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Change:</span>
                <span
                  className="font-semibold"
                  style={{
                    color: insight.details.change.startsWith("+")
                      ? "#10B981"
                      : insight.details.change.startsWith("-")
                      ? "#EF4444"
                      : "#6B7280",
                  }}
                >
                  {insight.details.change}
                </span>
              </div>
            )}

            {/* Confidence Score */}
            {insight.details.confidence && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Confidence:</span>
                  <span className="font-medium">
                    {Math.round(insight.details.confidence * 100)}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{
                      width: `${insight.details.confidence * 100}%`,
                      backgroundColor: typeConfig.color,
                    }}
                  ></div>
                </div>
              </div>
            )}

            {/* Additional Details */}
            {insight.details.period && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Period:</span>
                <span className="font-medium">{insight.details.period}</span>
              </div>
            )}

            {/* Recommendations */}
            {insight.details.recommendations && (
              <div className="mt-3">
                <p className="text-xs font-medium text-gray-600 mb-2">
                  Recommendations:
                </p>
                <ul className="space-y-1">
                  {insight.details.recommendations.map((rec, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700">{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}


    </div>
  );
}
