import { useState, useEffect } from "react";
import { Settings, Code, Save, RotateCcw } from "lucide-react";
import AutoForm from "./AutoForm";
import { set } from "./utils/objectHelper";
import CollapsibleSection from "./CollapsibleSection"; // Reusing existing component

export default function DynamicGraphEditor({ spec, onSpecChange, onSave }) {
    const [editorMode, setEditorMode] = useState("visual"); // "visual" | "json"
    const [localSpec, setLocalSpec] = useState(spec || {});

    useEffect(() => {
        setLocalSpec(spec || {});
    }, [spec]);

    const handleFieldChange = (path, value) => {
        const newSpec = set(localSpec, path, value);
        setLocalSpec({ ...newSpec }); // Force new reference
        onSpecChange?.(newSpec);
    };

    // Organize top-level sections
    const renderVisualEditor = () => {
        if (!localSpec) return null;

        // 1. General Settings (Title, Description, Size)
        const generalProps = {
            title: localSpec.title,
            description: localSpec.description,
            width: localSpec.width,
            height: localSpec.height,
            background: localSpec.background
        };

        // 2. Mark Settings
        const markProps = typeof localSpec.mark === 'object' ? localSpec.mark : { type: localSpec.mark };

        // 3. Encoding Settings
        const encodingProps = localSpec.encoding || {};

        return (
            <div className="space-y-4 pb-20">
                {/* General Section */}
                <CollapsibleSection title="General Settings" defaultOpen={true}>
                    <AutoForm data={generalProps} onChange={handleFieldChange} />
                </CollapsibleSection>

                {/* Mark Section */}
                <CollapsibleSection title="Mark Configuration" defaultOpen={true}>
                    <AutoForm
                        data={markProps}
                        pathPrefix="mark"
                        onChange={handleFieldChange}
                    />
                </CollapsibleSection>

                {/* Encoding Section - Iterating over channels */}
                <CollapsibleSection title="Encodings (Axes & Legends)" defaultOpen={true}>
                    {Object.keys(encodingProps).map(channel => (
                        <div key={channel} className="mb-4 last:mb-0">
                            <h5 className="text-xs font-bold text-gray-500 uppercase mb-2 border-b border-gray-100 pb-1">
                                {channel.toUpperCase()} Channel
                            </h5>
                            <AutoForm
                                data={encodingProps[channel]}
                                pathPrefix={`encoding.${channel}`}
                                onChange={handleFieldChange}
                            />
                        </div>
                    ))}
                </CollapsibleSection>

                {/* Other Sections (Axis, Legend, Config) can be added here */}
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full bg-white">
            {/* Header / Tabs */}
            <div className="border-b border-gray-100 px-4 pt-2 flex-shrink-0">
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

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto p-4">
                {editorMode === "visual" ? (
                    renderVisualEditor()
                ) : (
                    <div className="h-full">
                        <textarea
                            value={JSON.stringify(localSpec, null, 2)}
                            onChange={(e) => {
                                try {
                                    const parsed = JSON.parse(e.target.value);
                                    handleFieldChange("", parsed); // Reset root
                                } catch (err) {
                                    // Invalid JSON, ignore for now
                                }
                            }}
                            className="w-full h-full p-4 text-xs font-mono bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                )}
            </div>

            {/* Footer Actions */}
            <div className="border-t border-gray-100 p-4 bg-white flex-shrink-0">
                <div className="flex justify-between items-center">
                    <button
                        onClick={() => onSpecChange(spec)} // Reset to original prop
                        className="text-xs text-gray-500 hover:text-gray-900 flex items-center gap-1"
                    >
                        <RotateCcw className="w-3 h-3" /> Reset
                    </button>

                    <button
                        onClick={() => onSave?.(localSpec)}
                        className="px-4 py-2 text-xs font-medium text-white rounded-md transition-colors hover:opacity-90 flex items-center gap-2"
                        style={{ backgroundColor: "#2D2D7E" }}
                    >
                        <Save className="w-3.5 h-3.5" />
                        Apply Changes
                    </button>
                </div>
            </div>
        </div>
    );
}
