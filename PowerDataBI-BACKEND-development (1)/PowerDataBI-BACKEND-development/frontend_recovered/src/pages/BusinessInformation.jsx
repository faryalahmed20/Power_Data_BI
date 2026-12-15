import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ChevronRight, ChevronLeft, Check, Loader2, CheckCircle } from "lucide-react";

export default function BusinessInformation() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialData = location.state || {}; // Get data passed from BusinessSetup

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [formData, setFormData] = useState({
    ...initialData, // Merge initial data (businessName, industry)
    businessModel: "",
    keyMetrics: "",
    dataSource: "",
    reportingNeeds: "",
    decisionMaking: "",
  });

  const questions = [
    {
      id: "businessModel",
      question: "What is your primary business model?",
      options: [
        "B2B (Business to Business)",
        "B2C (Business to Consumer)",
        "B2B2C (Business to Business to Consumer)",
        "Marketplace/Platform",
        "Subscription-based",
        "Freemium",
        "Mixed/Hybrid",
      ],
    },
    {
      id: "keyMetrics",
      question: "Which metrics are most important for your business?",
      options: [
        "Revenue & Sales Growth",
        "Customer Acquisition Cost (CAC)",
        "Customer Lifetime Value (CLV)",
        "Conversion Rates",
        "Inventory Turnover",
        "Profit Margins",
        "User Engagement & Retention",
      ],
    },
    {
      id: "dataSource",
      question: "What is your primary revenue stream?",
      options: [
        "Product Sales",
        "Service Fees",
        "Subscription/Recurring Revenue",
        "Advertising",
        "Commission/Marketplace Fees",
        "Licensing",
        "Mixed Revenue Streams",
      ],
    },
    {
      id: "reportingNeeds",
      question: "What type of reports do you need most frequently?",
      options: [
        "Sales & Revenue Reports",
        "Customer Analytics & Behavior",
        "Financial Statements & P&L",
        "Inventory & Supply Chain",
        "Marketing Campaign Performance",
        "Operational Efficiency",
        "Custom/Ad-hoc Analysis",
      ],
    },
    {
      id: "salesCycleLength",
      question: "What is your typical sales cycle length (from lead to closed deal)?",
      type: "single",
      options: [
        "Instant / same day",
        "Less than a week",
        "1–4 weeks",
        "1–3 months",
        "3–6 months",
        "6+ months",
        "Not applicable",
      ],
    },
    {
      id: "geography",
      question: "What is your main operating geography?",
      type: "single",
      options: [
        "Single city / region",
        "National (one country)",
        "Multi-country (regional)",
        "Global",
      ],
    },
  ];

  const totalSteps = questions.length;
  const currentQuestion = questions[currentStep - 1];
  const progress = (currentStep / totalSteps) * 100;

  const handleOptionSelect = (value) => {
    setFormData({ ...formData, [currentQuestion.id]: value });
  };

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = () => {
    setIsLoading(true);

    // Simulate backend integration
    setTimeout(() => {
      setIsLoading(false);
      setIsSuccess(true);
      console.log("Business Information Final Submission:", formData);

      // Navigate after showing success message
      setTimeout(() => {
        navigate("/home/dashboards");
      }, 1500);
    }, 2000);
  };

  // Check if current question is answered (works for string values)
  // For multi-select (if implemented later), this would need to check array length
  const isCurrentQuestionAnswered = formData[currentQuestion.id] && formData[currentQuestion.id] !== "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Question Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8">
          {/* Modern Step Indicators - Inside Modal */}
          <div className="mb-8">
            <div className="flex items-center justify-center">
              {questions.map((_, index) => {
                const stepNumber = index + 1;
                const isCompleted = stepNumber < currentStep;
                const isCurrent = stepNumber === currentStep;

                return (
                  <div key={stepNumber} className="flex items-center flex-1">
                    {/* Step Circle */}
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${isCompleted
                            ? "text-white"
                            : isCurrent
                              ? "text-white ring-4 ring-blue-100"
                              : "bg-gray-200 text-gray-500"
                          }`}
                        style={{
                          backgroundColor: isCompleted || isCurrent ? "#2D2D7E" : undefined
                        }}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4" strokeWidth={3} />
                        ) : (
                          stepNumber
                        )}
                      </div>
                      {/* Step Label - Only show for current step on mobile */}
                      <span className={`mt-2 text-xs font-medium ${isCurrent ? 'text-gray-700' : 'text-gray-400 hidden md:block'}`}>
                        Step {stepNumber}
                      </span>
                    </div>

                    {/* Connector Line */}
                    {stepNumber < totalSteps && (
                      <div
                        className={`flex-1 h-0.5 mx-2 transition-all`}
                        style={{
                          backgroundColor: stepNumber < currentStep ? "#1EA7DE" : "#E5E7EB"
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <h2
            className="text-xl md:text-2xl font-semibold mb-6"
            style={{ color: "#2D2D7E" }}
          >
            {currentQuestion.question}
          </h2>

          {/* Options */}
          <div className="space-y-2 mb-8">
            {currentQuestion.options.map((option) => (
              <button
                key={option}
                onClick={() => handleOptionSelect(option)}
                disabled={isLoading || isSuccess}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-all duration-200 cursor-pointer ${formData[currentQuestion.id] === option
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                  } ${isLoading || isSuccess ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-sm font-medium ${formData[currentQuestion.id] === option
                        ? "text-blue-600"
                        : "text-gray-700"
                      }`}
                  >
                    {option}
                  </span>
                  {formData[currentQuestion.id] === option && (
                    <div
                      className="w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: "#1EA7DE" }}
                    >
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={handleBack}
              disabled={currentStep === 1 || isLoading || isSuccess}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${currentStep === 1 || isLoading || isSuccess
                  ? "opacity-50 cursor-not-allowed border-gray-200 text-gray-400"
                  : "border-gray-300 text-gray-700 hover:bg-gray-50"
                }`}
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>

            <button
              onClick={handleNext}
              disabled={!isCurrentQuestionAnswered || isLoading || isSuccess}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm hover:shadow transition-all cursor-pointer ${!isCurrentQuestionAnswered || isLoading || isSuccess ? "opacity-50 cursor-not-allowed" : ""
                } ${isSuccess ? 'bg-green-600 hover:bg-green-700' : ''}`}
              style={{
                backgroundColor: isSuccess ? undefined : (!isCurrentQuestionAnswered || isLoading ? "#9CA3AF" : "#2D2D7E"),
                // Override background color for active state only when not disabled
                ...(isCurrentQuestionAnswered && !isLoading && !isSuccess && { backgroundColor: "#2D2D7E" })
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Business...
                </>
              ) : isSuccess ? (
                <>
                  <CheckCircle className="h-4 w-4" />
                  Success!
                </>
              ) : (
                <>
                  {currentStep === totalSteps ? "Finish" : "Next"}
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Skip Option */}
        <div className="text-center mt-4">
          <button
            onClick={() => navigate("/home/dashboards")}
            disabled={isLoading || isSuccess}
            className={`text-sm text-gray-500 hover:text-gray-700 underline cursor-pointer ${isLoading || isSuccess ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
