const stages = [
  { key: "pending",    label: "Pending" },
  { key: "analyzing",  label: "Analyzing" },
  { key: "generating", label: "Generating" },
  { key: "completed",  label: "Completed" },
];

const STATUS_STAGE = {
  pending:    0,
  analyzing:  1,
  generating: 2,
  completed:  3,
};

export default function PromptLoadingState({ status }) {
  const currentStage = STATUS_STAGE[status] ?? 0;

  return (
    <div className="p-4 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-100">
      <div className="flex items-center gap-3 mb-3">
        <div className="relative">
          <div className="w-8 h-8 rounded-full border-4 border-blue-200 border-t-transparent animate-spin" style={{ borderTopColor: '#2D2D7E' }}></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#2D2D7E' }}></div>
          </div>
        </div>
        <div>
          <p className="font-medium text-sm" style={{ color: '#2D2D7E' }}>
            Power Data BI is working...
          </p>
          <p className="text-xs text-gray-600">
            {status === "pending"    ? "Queued, waiting to start..."
              : status === "analyzing"  ? "Analyzing your data..."
              : status === "generating" ? "Building visualization..."
              : "Processing..."}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            backgroundColor: '#2D2D7E',
            width: `${((currentStage + 1) / stages.length) * 100}%`,
          }}
        ></div>
      </div>

      {/* Stage indicators */}
      <div className="mt-3 flex justify-between">
        {stages.map((stage, index) => (
          <div key={stage.key} className="flex flex-col items-center flex-1">
            <div
              className={`w-2 h-2 rounded-full transition-all duration-300 ${index <= currentStage
                  ? 'scale-100 opacity-100'
                  : 'scale-75 opacity-40'
                }`}
              style={{
                backgroundColor: index <= currentStage ? '#2D2D7E' : '#D1D5DB',
              }}
            ></div>
            <span
              className={`text-[10px] mt-1 text-center transition-opacity duration-300 ${index === currentStage ? 'opacity-100 font-medium' : 'opacity-50'
                }`}
              style={{ color: index === currentStage ? '#2D2D7E' : '#6B7280' }}
            >
              {stage.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
