import { useState, useEffect } from "react";
import { Settings, Code, BarChart3, Sliders, Palette } from "lucide-react";
import CollapsibleSection from "./CollapsibleSection";
import ChartTypeSelector from "./sections/ChartTypeSelector";
import EncodingEditor from "./sections/EncodingEditor";
import StyleEditor from "./sections/StyleEditor";
import { getDataFields, getMarkType, getEncoding } from "../../utils/vegaSpecParser";
import { updateMarkType, updateEncoding, updateColor, updateOpacity } from "../../utils/specBuilder";

export default function ManualEditorPanel({ spec, data, onSpecChange, onSave }) {
    const [editorMode, setEditorMode] = useState("visual"); // "visual" | "json"
    const [currentSpec, setCurrentSpec] = useState(spec);

    // Extract current values from spec
    const fields = getDataFields(currentSpec);
    const markType = getMarkType(currentSpec);
    const xEncoding = getEncoding(currentSpec, "x");
    const yEncoding = getEncoding(currentSpec, "y");
    const markConfig = typeof currentSpec?.mark === "object" ? currentSpec.mark : {};

    useEffect(() => {
        setCurrentSpec(spec);
    }, [spec]);

    // Handle changes
    const handleMarkTypeChange = (newType) => {
        const updated = updateMarkType(currentSpec, newType);
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleXFieldChange = (field) => {
        const updated = updateEncoding(currentSpec, "x", {
            ...xEncoding,
            field: field,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleYFieldChange = (field) => {
        const updated = updateEncoding(currentSpec, "y", {
            ...yEncoding,
            field: field,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleXAggChange = (agg) => {
        const updated = updateEncoding(currentSpec, "x", {
            ...xEncoding,
            aggregate: agg || undefined,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleYAggChange = (agg) => {
        const updated = updateEncoding(currentSpec, "y", {
            ...yEncoding,
            aggregate: agg || undefined,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleXTypeChange = (type) => {
        const updated = updateEncoding(currentSpec, "x", {
            ...xEncoding,
            type: type,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleYTypeChange = (type) => {
        const updated = updateEncoding(currentSpec, "y", {
            ...yEncoding,
            type: type,
        });
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleColorChange = (color) => {
        const updated = updateColor(currentSpec, color);
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    const handleOpacityChange = (opacity) => {
        const updated = updateOpacity(currentSpec, opacity);
        setCurrentSpec(updated);
        onSpecChange?.(updated);
    };

    return (
        <div className="flex flex-col h-full">
            {/* Sub-tabs: Visual Editor / JSON Editor */}
            <div className="border-b border-gray-100 px-4 pt-2">
                <div className="flex gap-1">
                    <button
                        onClick={() => setEditorMode("visual")}
                        className={`px-4 py-2 text-xs font-medium rounded-t-lg transition-colors ${editorMode === "visual"
                                ? "bg-white text-gray-900 border-t border-x border-gray-200"
                                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                            }`}
                    >
                        <div className="flex items-center gap-2">
                            <Settings className="w-3.5 h-3.5" />
                            <span>Visual Editor</span>
                        </div>
                    </button>
                    <button
                        onClick={() => setEditorMode("json")}
                        className={`px-4 py-2 text-xs font-medium rounded-t-lg transition-colors ${editorMode === "json"
                                ? "bg-white text-gray-900 border-t border-x border-gray-200"
                                : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                            }`}
                    >
                        <div className="flex items-center gap-2">
                            <Code className="w-3.5 h-3.5" />
                            <span>JSON Editor</span>
                        </div>
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-4">
                {editorMode === "visual" ? (
                    <div className="space-y-3">
                        {/* Chart Type Section */}
                        <CollapsibleSection title="Chart Type" icon={BarChart3} defaultOpen={true}>
                            <ChartTypeSelector value={markType} onChange={handleMarkTypeChange} />
                        </CollapsibleSection>

                        {/* Data & Encoding Section */}
                        <CollapsibleSection title="Data & Encoding" icon={Sliders} defaultOpen={true}>
                            <EncodingEditor
                                fields={fields}
                                xField={xEncoding.field}
                                yField={yEncoding.field}
                                xAgg={xEncoding.aggregate}
                                yAgg={yEncoding.aggregate}
                                xType={xEncoding.type}
                                yType={yEncoding.type}
                                onXFieldChange={handleXFieldChange}
                                onYFieldChange={handleYFieldChange}
                                onXAggChange={handleXAggChange}
                                onYAggChange={handleYAggChange}
                                onXTypeChange={handleXTypeChange}
                                onYTypeChange={handleYTypeChange}
                            />
                        </CollapsibleSection>

                        {/* Styling Section */}
                        <CollapsibleSection title="Styling" icon={Palette} defaultOpen={false}>
                            <StyleEditor
                                color={markConfig.color}
                                opacity={markConfig.opacity}
                                onColorChange={handleColorChange}
                                onOpacityChange={handleOpacityChange}
                            />
                        </CollapsibleSection>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* JSON Editor Content */}
                        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                            <pre className="text-xs text-gray-800 overflow-auto max-h-96">
                                {JSON.stringify(currentSpec, null, 2)}
                            </pre>
                        </div>
                        <p className="text-xs text-gray-500 text-center">
                            Advanced JSON editor with Monaco will be integrated here
                        </p>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            <div className="border-t border-gray-100 p-4 bg-white">
                <div className="flex justify-end gap-2">
                    <button
                        className="px-4 py-2 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onSave?.(currentSpec)}
                        className="px-4 py-2 text-xs font-medium text-white rounded-md transition-colors hover:opacity-90"
                        style={{ backgroundColor: "#2D2D7E" }}
                    >
                        Apply Changes
                    </button>
                </div>
            </div>
        </div>
    );
}
