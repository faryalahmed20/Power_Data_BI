import { useState, useEffect } from "react";
import { X, HelpCircle } from "lucide-react";
import { contextQuestions } from "../../data/mockQuestions";

export default function ContextQuestionsModal({
  isOpen,
  onClose,
  onBack,
  onSubmit,
  selectedDatasets,
  initialAnswers = {},
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Update local state when initialAnswers changes
  useEffect(() => {
    setAnswers(initialAnswers);
  }, [initialAnswers]);

  if (!isOpen) return null;

  const handleAnswerChange = (questionText, value) => {
    setAnswers((prev) => ({
      ...prev,
      [questionText]: value,
    }));
  };

  const handleSubmit = () => {
    if (!isFormValid()) return;
    setIsSubmitting(true);
    onSubmit(answers);
  };

  const isFormValid = () => {
    return contextQuestions
      .filter((q) => q.required)
      .every((q) => answers[q.question] && answers[q.question].trim() !== "");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Context & Goals
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Help us tailor the dashboard to your needs
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="space-y-5">
            {contextQuestions.map((question) => (
              <div key={question.id} className="space-y-2">
                <label className="block">
                  <div className="flex items-center gap-2 mb-1">
                    <HelpCircle className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                    <span className="text-sm font-medium" style={{ color: "#2D2D7E" }}>
                      {question.question}
                    </span>
                    {question.required && <span className="text-red-500">*</span>}
                  </div>
                  <p className="text-xs text-gray-500 mb-2 ml-6">
                    {question.description}
                  </p>
                </label>
                
                {question.type === "select" ? (
                  <select
                    value={answers[question.question] || ""}
                    onChange={(e) => handleAnswerChange(question.question, e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors"
                  >
                    <option value="">{question.placeholder}</option>
                    {question.options?.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : question.type === "textarea" ? (
                  <textarea
                    value={answers[question.question] || ""}
                    onChange={(e) => handleAnswerChange(question.question, e.target.value)}
                    placeholder={question.placeholder}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors min-h-[80px]"
                  />
                ) : (
                  <input
                    type="text"
                    value={answers[question.question] || ""}
                    onChange={(e) => handleAnswerChange(question.question, e.target.value)}
                    placeholder={question.placeholder}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onBack}
            className="px-4 py-2 text-sm rounded-md font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Back
          </button>
          <button
            onClick={handleSubmit}
            disabled={!isFormValid() || isSubmitting}
            className="px-4 py-2 text-sm rounded-md font-medium text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: isFormValid() ? "#2D2D7E" : "#9CA3AF",
            }}
          >
            {isSubmitting ? "Creating..." : "Create Dashboard"}
          </button>
        </div>
      </div>
    </div>
  );
}
