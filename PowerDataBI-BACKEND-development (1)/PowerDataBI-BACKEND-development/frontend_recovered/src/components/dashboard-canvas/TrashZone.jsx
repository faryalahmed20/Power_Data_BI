import { Trash2 } from "lucide-react";
import { useState } from "react";

export default function TrashZone({ isVisible, isHovering: externalIsHovering, onDrop }) {
    const [internalIsHovering, setInternalIsHovering] = useState(false);
    const isHovering = externalIsHovering || internalIsHovering;

    if (!isVisible) return null;

    return (
        <div
            className={`fixed bottom-0 left-0 right-0 z-50 transition-all duration-300 ${isVisible ? "translate-y-0" : "translate-y-full"
                }`}
            onDragOver={(e) => {
                e.preventDefault();
                setInternalIsHovering(true);
            }}
            onDragLeave={() => setInternalIsHovering(false)}
            onDrop={(e) => {
                e.preventDefault();
                setInternalIsHovering(false);
                if (onDrop) onDrop();
            }}
        >
            <div
                className={`relative overflow-hidden transition-all duration-300 ${isHovering ? "h-32" : "h-24"
                    }`}
                style={{
                    background: isHovering
                        ? "linear-gradient(to top, #DC2626, #EF4444)"
                        : "linear-gradient(to top, #991B1B, #DC2626)",
                }}
            >
                {/* Animated Background Pattern */}
                <div
                    className="absolute inset-0 opacity-10"
                    style={{
                        backgroundImage:
                            "repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.1) 10px, rgba(255,255,255,0.1) 20px)",
                    }}
                ></div>

                {/* Content */}
                <div className="relative h-full flex flex-col items-center justify-center text-white">
                    <div
                        className={`transition-transform duration-300 ${isHovering ? "scale-125" : "scale-100"
                            }`}
                    >
                        <Trash2
                            className={`w-12 h-12 mb-2 ${isHovering ? "animate-bounce" : ""
                                }`}
                        />
                    </div>
                    <p className="text-lg font-semibold">
                        {isHovering ? "Release to Delete" : "Drop Here to Delete"}
                    </p>
                    <p className="text-sm opacity-75 mt-1">
                        {isHovering ? "Chart will be removed" : "Drag charts here to remove them"}
                    </p>
                </div>

                {/* Glow Effect */}
                {isHovering && (
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                            boxShadow: "inset 0 0 60px rgba(255, 255, 255, 0.3)",
                        }}
                    ></div>
                )}
            </div>
        </div>
    );
}
