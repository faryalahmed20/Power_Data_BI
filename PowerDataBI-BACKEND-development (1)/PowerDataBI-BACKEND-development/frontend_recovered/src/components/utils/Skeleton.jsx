// Base Skeleton component with shimmer animation
export function Skeleton({ className = "", width, height }) {
  return (
    <div
      className={`animate-pulse bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 bg-[length:200%_100%] rounded ${className}`}
      style={{
        width: width || '100%',
        height: height || '100%',
        animation: 'shimmer 2s infinite linear',
      }}
    >
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes shimmer {
          0% {
            background-position: -200% 0;
          }
          100% {
            background-position: 200% 0;
          }
        }
      `}} />
    </div>
  );
}

// Table Skeleton for ManageMembers
export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="w-full">
      {/* Table Header */}
      <div className="flex gap-4 p-4 border-b border-gray-200 bg-gray-50">
        <Skeleton width="40px" height="20px" />
        <Skeleton width="150px" height="20px" />
        <Skeleton width="200px" height="20px" />
        <Skeleton width="120px" height="20px" />
        <Skeleton width="100px" height="20px" />
      </div>

      {/* Table Rows */}
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex gap-4 p-4 border-b border-gray-100">
          <Skeleton width="40px" height="40px" className="rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton width="180px" height="16px" />
            <Skeleton width="220px" height="14px" />
          </div>
          <Skeleton width="100px" height="24px" className="rounded-full" />
          <Skeleton width="80px" height="32px" className="rounded-md" />
        </div>
      ))}
    </div>
  );
}

// Dashboard Card Skeleton for ManageDashboards
export function DashboardCardSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          {/* Icon and Title */}
          <div className="flex items-start gap-4">
            <Skeleton width="48px" height="48px" className="rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton width="60%" height="20px" />
              <Skeleton width="40%" height="14px" />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Skeleton width="100%" height="12px" />
            <Skeleton width="80%" height="12px" />
          </div>

          {/* Stats */}
          <div className="flex gap-4 pt-2">
            <div className="flex-1 space-y-1">
              <Skeleton width="60px" height="12px" />
              <Skeleton width="40px" height="16px" />
            </div>
            <div className="flex-1 space-y-1">
              <Skeleton width="60px" height="12px" />
              <Skeleton width="40px" height="16px" />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <Skeleton width="100%" height="36px" className="rounded-lg" />
            <Skeleton width="36px" height="36px" className="rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Layout Skeleton for Management pages
export function LayoutSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50">
      {/* Header Skeleton */}
      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-4">
              <Skeleton width="120px" height="24px" />
            </div>
            <div className="flex items-center gap-4">
              <Skeleton width="40px" height="40px" className="rounded-full" />
              <Skeleton width="100px" height="20px" />
            </div>
          </div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Page Title */}
          <div className="space-y-2">
            <Skeleton width="200px" height="32px" />
            <Skeleton width="300px" height="16px" />
          </div>

          {/* Action Bar */}
          <div className="flex justify-between items-center">
            <Skeleton width="250px" height="40px" className="rounded-lg" />
            <Skeleton width="150px" height="40px" className="rounded-lg" />
          </div>

          {/* Main Content Area */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="space-y-4">
              <Skeleton width="100%" height="200px" className="rounded-lg" />
              <Skeleton width="100%" height="200px" className="rounded-lg" />
              <Skeleton width="100%" height="200px" className="rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Chart Card Skeleton for Dashboard Canvas
export function ChartCardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <div className="flex items-center gap-2 flex-1">
              <Skeleton width="16px" height="16px" />
              <div className="flex-1 space-y-1">
                <Skeleton width="60%" height="14px" />
                <Skeleton width="40%" height="12px" />
              </div>
            </div>
            <div className="flex gap-1">
              <Skeleton width="28px" height="28px" className="rounded" />
              <Skeleton width="28px" height="28px" className="rounded" />
            </div>
          </div>

          {/* Chart Content Area */}
          <div className="p-6">
            <div className="space-y-3">
              {/* Chart placeholder */}
              <Skeleton width="100%" height="250px" className="rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Metrics Card Skeleton for Dashboard KPIs
export function MetricsCardSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <Skeleton width="60%" height="14px" className="mb-2" />
              <Skeleton width="40%" height="12px" />
            </div>
            <Skeleton width="40px" height="40px" className="rounded-lg" />
          </div>
          
          <div className="space-y-2">
            <Skeleton width="50%" height="32px" />
            <Skeleton width="70%" height="12px" />
          </div>
        </div>
      ))}
    </div>
  );
}
