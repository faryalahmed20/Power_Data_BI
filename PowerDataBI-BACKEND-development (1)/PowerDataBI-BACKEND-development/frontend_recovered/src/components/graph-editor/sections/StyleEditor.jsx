export default function StyleEditor({ color, opacity, onColorChange, onOpacityChange }) {
    return (
        <div className="space-y-4">
            {/* Color Picker */}
            <div className="space-y-2">
                <label className="text-xs font-medium text-gray-700">Color</label>
                <div className="flex items-center gap-3">
                    <input
                        type="color"
                        value={color || "#2D2D7E"}
                        onChange={(e) => onColorChange(e.target.value)}
                        className="w-12 h-10 rounded border border-gray-200 cursor-pointer"
                    />
                    <input
                        type="text"
                        value={color || "#2D2D7E"}
                        onChange={(e) => onColorChange(e.target.value)}
                        placeholder="#2D2D7E"
                        className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            </div>

            {/* Opacity Slider */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-gray-700">Opacity</label>
                    <span className="text-xs text-gray-500">{Math.round((opacity || 1) * 100)}%</span>
                </div>
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={opacity || 1}
                    onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                    style={{
                        background: `linear-gradient(to right, #2D2D7E 0%, #2D2D7E ${(opacity || 1) * 100}%, #e5e7eb ${(opacity || 1) * 100}%, #e5e7eb 100%)`
                    }}
                />
            </div>
        </div>
    );
}
