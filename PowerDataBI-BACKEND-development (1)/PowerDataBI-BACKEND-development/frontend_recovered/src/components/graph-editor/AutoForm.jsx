import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { TextInput, NumberInput, ColorInput, SelectInput, ToggleInput } from "./inputs/AtomicInputs";
import { getFieldConfig } from "./utils/schemaMap";

/**
 * Recursive component that renders a form based on the data structure
 */
export default function AutoForm({ data, pathPrefix = "", onChange }) {
    if (!data || typeof data !== "object") return null;

    // Helper to infer type if not in schema
    const inferType = (val) => {
        if (typeof val === "boolean") return "boolean";
        if (typeof val === "number") return "number";
        if (typeof val === "string") {
            if (val.startsWith("#") || val.startsWith("rgb")) return "color";
            return "text";
        }
        return "text";
    };

    return (
        <div className="space-y-3">
            {Object.keys(data).map((key) => {
                const value = data[key];
                const currentPath = pathPrefix ? `${pathPrefix}.${key}` : key;
                const config = getFieldConfig(currentPath) || {};

                // Skip internal keys or complex arrays for now (unless handled)
                if (key === "data" || key === "transform") return null;
                if (key.startsWith("$")) return null;

                // 1. Handle Nested Objects (Recursion)
                if (typeof value === "object" && value !== null && !Array.isArray(value)) {
                    return (
                        <CollapsibleGroup
                            key={currentPath}
                            title={config.label || key}
                            path={currentPath}
                        >
                            <AutoForm
                                data={value}
                                pathPrefix={currentPath}
                                onChange={onChange}
                            />
                        </CollapsibleGroup>
                    );
                }

                // 2. Handle Arrays (Simplified for now - just show count or basic list)
                if (Array.isArray(value)) {
                    return null; // TODO: Implement Array Editor
                }

                // 3. Render Atomic Inputs
                const inputType = config.type || inferType(value);
                const label = config.label || key;

                switch (inputType) {
                    case "color":
                        return (
                            <ColorInput
                                key={currentPath}
                                label={label}
                                value={value}
                                onChange={(val) => onChange(currentPath, val)}
                            />
                        );
                    case "select":
                        return (
                            <SelectInput
                                key={currentPath}
                                label={label}
                                value={value}
                                options={config.options || []}
                                onChange={(val) => onChange(currentPath, val)}
                            />
                        );
                    case "number":
                        return (
                            <NumberInput
                                key={currentPath}
                                label={label}
                                value={value}
                                min={config.min}
                                max={config.max}
                                step={config.step}
                                onChange={(val) => onChange(currentPath, val)}
                            />
                        );
                    case "boolean":
                        return (
                            <ToggleInput
                                key={currentPath}
                                label={label}
                                value={value}
                                onChange={(val) => onChange(currentPath, val)}
                            />
                        );
                    default:
                        return (
                            <TextInput
                                key={currentPath}
                                label={label}
                                value={value}
                                onChange={(val) => onChange(currentPath, val)}
                            />
                        );
                }
            })}
        </div>
    );
}

function CollapsibleGroup({ title, children, defaultOpen = false }) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white mb-2">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-2 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
                <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">{title}</span>
                {isOpen ? (
                    <ChevronDown className="w-3 h-3 text-gray-500" />
                ) : (
                    <ChevronRight className="w-3 h-3 text-gray-500" />
                )}
            </button>

            {isOpen && (
                <div className="p-3 border-t border-gray-200 space-y-3">
                    {children}
                </div>
            )}
        </div>
    );
}
