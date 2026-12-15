import { Skeleton } from "../utils/Skeleton";

export default function DatasetListSkeleton({ count = 3 }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between"
        >
          <div className="flex items-center gap-4 flex-1">
            {/* Icon Skeleton */}
            <Skeleton width="48px" height="48px" className="rounded-lg" />
            
            <div className="space-y-2 flex-1 max-w-md">
              {/* Title Skeleton */}
              <Skeleton width="60%" height="20px" />
              {/* Description Skeleton */}
              <Skeleton width="40%" height="14px" />
            </div>
          </div>

          <div className="flex items-center gap-8">
            {/* Metadata Skeletons */}
            <div className="hidden md:block space-y-1">
              <Skeleton width="80px" height="12px" />
              <Skeleton width="60px" height="14px" />
            </div>
            <div className="hidden md:block space-y-1">
              <Skeleton width="80px" height="12px" />
              <Skeleton width="60px" height="14px" />
            </div>
            
            {/* Action Button Skeleton */}
            <Skeleton width="32px" height="32px" className="rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
