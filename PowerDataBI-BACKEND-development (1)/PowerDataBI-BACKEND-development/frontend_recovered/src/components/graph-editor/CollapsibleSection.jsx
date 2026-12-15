import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

export default function CollapsibleSection({ title, icon: Icon, children, defaultOpen = false }) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-3 hover:bg-gray-50 transition-colors"
            >
                <div className="flex items-center gap-2">
                    {Icon && <Icon className="w-4 h-4" style={{ color: "#2D2D7E" }} />}
                    <span className="text-sm font-medium text-gray-900">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                ) : (
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                )}
            </button>

            {isOpen && (
                <div className="p-4 border-t border-gray-100 bg-gray-50/50">
                    {children}
                </div>
            )}
        </div>
    );
}
