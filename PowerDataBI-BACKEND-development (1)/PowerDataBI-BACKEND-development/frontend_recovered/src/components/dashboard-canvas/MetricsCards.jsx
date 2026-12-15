import { useState, useEffect } from "react";
import { MetricsCardSkeleton } from "../utils/Skeleton";

export default function MetricsCards() {
  const [isLoading, setIsLoading] = useState(true);

  const metrics = [
    { label: "Total Sales", value: "5460K" },
    { label: "Total Expenses", value: "3690K" },
    { label: "Total Profit", value: "1750K" },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return <MetricsCardSkeleton count={3} />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {metrics.map((metric, index) => (
        <div
          key={index}
          className="bg-white rounded-xl p-6 shadow-sm border border-blue-100 hover:shadow-md transition-shadow"
        >
          <p className="text-sm font-medium mb-2" style={{color: '#1EA7DE'}}>
            {metric.label}
          </p>
          <p className="text-3xl font-bold" style={{color: '#2D2D7E'}}>{metric.value}</p>
          <div className="h-1 rounded-full mt-4" style={{background: 'linear-gradient(to right, #1EA7DE, #E8F4F8)'}}></div>
        </div>
      ))}
    </div>
  );
}
