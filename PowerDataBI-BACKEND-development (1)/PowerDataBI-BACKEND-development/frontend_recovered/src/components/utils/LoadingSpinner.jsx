import { Loader2 } from "lucide-react";

export default function LoadingSpinner({ message = "Loading...", size = "default" }) {
  // Size variants
  const sizes = {
    small: {
      spinner: "w-8 h-8",
      container: "py-8",
      text: "text-xs",
    },
    default: {
      spinner: "w-10 h-10",
      container: "py-16",
      text: "text-sm",
    },
    large: {
      spinner: "w-14 h-14",
      container: "py-24",
      text: "text-base",
    },
  };

  const currentSize = sizes[size] || sizes.default;

  return (
    <div className={`flex flex-col items-center justify-center ${currentSize.container}`}>
      {/* Simple spinner */}
      <Loader2 
        className={`${currentSize.spinner} animate-spin`} 
        style={{ color: "#1EA7DE" }} 
      />
      
      {/* Loading message */}
      <p className={`${currentSize.text} text-gray-600 mt-4`}>
        {message}
      </p>
    </div>
  );
}
