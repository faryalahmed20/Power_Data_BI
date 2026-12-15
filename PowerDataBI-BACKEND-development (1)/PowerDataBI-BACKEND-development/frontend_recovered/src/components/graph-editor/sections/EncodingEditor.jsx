const AGGREGATIONS = [
    { value: "", label: "None" },
    { value: "sum", label: "Sum" },
    { value: "mean", label: "Average" },
    { value: "count", label: "Count" },
    { value: "min", label: "Minimum" },
    { value: "max", label: "Maximum" },
];

const FIELD_TYPES = [
    { value: "quantitative", label: "Quantitative" },
    { value: "nominal", label: "Nominal" },
    { value: "ordinal", label: "Ordinal" },
    { value: "temporal", label: "Temporal" },
];

export default function EncodingEditor({
    fields = [],
    xField,
    yField,
    xAgg,
    yAgg,
    xType,
    yType,
    onXFieldChange,
    onYFieldChange,
    onXAggChange,
    onYAggChange,
    onXTypeChange,
    onYTypeChange
}) {
    return (
        <div className="space-y-4">
            {/* X Axis */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700">X-Axis</label>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="text-xs text-gray-500 mb-1 block">Field</label>
                        <select
                            value={xField || ""}
                            onChange={(e) => onXFieldChange(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">Select field...</option>
                            {fields.map((field) => (
                                <option key={field} value={field}>{field}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs text-gray-500 mb-1 block">Aggregate</label>
                        <select
                            value={xAgg || ""}
                            onChange={(e) => onXAggChange(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            {AGGREGATIONS.map((agg) => (
                                <option key={agg.value} value={agg.value}>{agg.label}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div>
                    <label className="text-xs text-gray-500 mb-1 block">Type</label>
                    <select
                        value={xType || "quantitative"}
                        onChange={(e) => onXTypeChange(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        {FIELD_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Y Axis */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700">Y-Axis</label>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="text-xs text-gray-500 mb-1 block">Field</label>
                        <select
                            value={yField || ""}
                            onChange={(e) => onYFieldChange(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">Select field...</option>
                            {fields.map((field) => (
                                <option key={field} value={field}>{field}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs text-gray-500 mb-1 block">Aggregate</label>
                        <select
                            value={yAgg || ""}
                            onChange={(e) => onYAggChange(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            {AGGREGATIONS.map((agg) => (
                                <option key={agg.value} value={agg.value}>{agg.label}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div>
                    <label className="text-xs text-gray-500 mb-1 block">Type</label>
                    <select
                        value={yType || "quantitative"}
                        onChange={(e) => onYTypeChange(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        {FIELD_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
}
