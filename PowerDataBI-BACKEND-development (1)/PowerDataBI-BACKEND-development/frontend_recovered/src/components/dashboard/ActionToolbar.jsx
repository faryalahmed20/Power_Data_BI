
import React, { useState } from 'react';
import {
  FileText,
  GitBranch,
  Activity,
  Sparkles,
  Calculator
} from 'lucide-react';

const actions = [
  {
    label: 'What-If Analysis',
    icon: GitBranch,
    key: 'causal',
    accent: '#1EA7DE'
  },
  {
    label: 'Business Simulator',
    icon: Calculator,
    key: 'simulator',
    accent: '#D97706'
  },
  {
    label: 'Trend Analyzer',
    icon: Activity,
    key: 'trend',
    accent: '#7C3AED'
  },
  {
    label: 'AI Insights',
    icon: Sparkles,
    key: 'insights',
    accent: '#059669'
  },
  {
    label: 'Executive Summary',
    icon: FileText,
    key: 'summary',
    accent: '#2D2D7E'
  },
];

const ActionToolbar = ({
  onShowSummary,
  onShowCausal,
  onShowTrend,
  onShowInsights,
  onShowSimulator
}) => {
  const [hoveredKey, setHoveredKey] = useState(null);

  const handlers = {
    summary: onShowSummary,
    causal: onShowCausal,
    trend: onShowTrend,
    insights: onShowInsights,
    simulator: onShowSimulator,
  };

  return (
    <div className="flex flex-col items-start justify-center h-full py-4 pl-3">
      <div className="relative flex flex-col items-center gap-1 py-4 px-2 bg-white rounded-2xl border border-gray-200 shadow-md">

        {/* Left accent bar */}
        <div
          className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full"
          style={{
            backgroundColor: '#2D2D7E',
            opacity: 0.18
          }}
        />

        {actions.map((action, i) => {
          const Icon = action.icon;
          const isHovered = hoveredKey === action.key;

          return (
            <React.Fragment key={action.key}>
              <button
                onClick={handlers[action.key]}
                onMouseEnter={() => setHoveredKey(action.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className="group/btn relative flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-200"
                title={action.label}
              >
                {/* Icon container */}
                <div
                  className="flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-200"
                  style={{
                    backgroundColor: isHovered
                      ? `${action.accent}15`
                      : 'transparent',
                    transform: isHovered
                      ? 'scale(1.12)'
                      : 'scale(1)',
                  }}
                >
                  <Icon
                    className="w-5 h-5 transition-colors duration-200"
                    style={{
                      color: isHovered
                        ? action.accent
                        : '#9ca3af'
                    }}
                  />
                </div>

                {/* Tooltip */}
                <div
                  className="absolute left-full ml-3 pointer-events-none z-50 whitespace-nowrap transition-all duration-200"
                  style={{
                    opacity: isHovered ? 1 : 0,
                    transform: isHovered
                      ? 'translateX(0)'
                      : 'translateX(8px)',
                  }}
                >
                  {/* Arrow */}
                  <div
                    className="absolute right-full top-1/2 -translate-y-1/2 border-[6px] border-transparent"
                    style={{
                      borderRightColor: action.accent
                    }}
                  />

                  {/* Tooltip body */}
                  <div
                    className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl shadow-lg"
                    style={{
                      background: `linear-gradient(135deg, ${action.accent}ee, ${action.accent}cc)`,
                    }}
                  >
                    <Icon className="w-3.5 h-3.5 text-white/80 shrink-0" />

                    <span className="text-xs font-semibold text-white tracking-wide">
                      {action.label}
                    </span>
                  </div>
                </div>
              </button>

              {i < actions.length - 1 && (
                <div className="w-5 h-px bg-gray-100 mx-auto" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export default ActionToolbar;
