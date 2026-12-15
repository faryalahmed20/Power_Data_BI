import { BarChart3 } from "lucide-react";

const CHART_TYPES = [
    { value: "bar", label: "Bar", icon: "📊" },
    { value: "line", label: "Line", icon: "📈" },
    { value: "area", label: "Area", icon: "📉" },
    { value: "point", label: "Scatter", icon: "⚫" },
    { value: "arc", label: "Pie", icon: "🥧" },
];

export default function ChartTypeSelector({ value, onChange }) {
    return (
        <div className="space-y-3">
            <label className="text-xs font-medium text-gray-700">Chart Type</label>
            <div className="grid grid-cols-2 gap-2">
                {CHART_TYPES.map((type) => (
                    <button
                        key={type.value}
                        onClick={() => onChange(type.value)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all ${value === type.value
                                ? "border-[#2D2D7E] bg-[#2D2D7E]/5"
                                : "border-gray-200 hover:border-gray-300"
                            }`}
                    >
                        <span className="text-lg">{type.icon}</span>
                        <span className="text-xs font-medium text-gray-900">{type.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}
