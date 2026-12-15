import { Link } from "react-router-dom";
import { MoreVertical, Trash, Pencil, LayoutDashboard } from "lucide-react";
import { useState, useRef, useEffect } from "react";

export default function DashboardCard({ dashboard, onDelete, onEdit }) {
  const Icon = dashboard.icon || LayoutDashboard;
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const toggleDropdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDropdownOpen((prev) => !prev);
  };

  const handleEdit = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onEdit) onEdit(dashboard.id);
    setIsDropdownOpen(false);
  };

  const handleDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete) onDelete(dashboard.id);
    setIsDropdownOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <Link to={`/dashboard/${dashboard.id}`} className="group block">
      <div className="bg-white border border-gray-200 rounded-lg transition-all hover:shadow-lg hover:border-gray-300 overflow-hidden flex flex-col h-44">
        {/* Card Header */}
        <div className="p-5 pb-4 flex-1 overflow-hidden">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: "#EFF6FF" }}
              >
                <Icon className="w-5 h-5" style={{ color: "#1EA7DE" }} />
              </div>
              <div className="flex-1 min-w-0">
                <h3
                  className="text-base font-semibold truncate group-hover:text-blue-600 transition-colors"
                  style={{ color: "#2D2D7E" }}
                >
                  {dashboard.title}
                </h3>
              </div>
            </div>
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={toggleDropdown}
                className="p-1 hover:bg-gray-100 rounded transition-colors cursor-pointer"
                aria-haspopup="true"
                aria-expanded={isDropdownOpen}
              >
                <MoreVertical className="w-4 h-4 text-gray-400" />
              </button>
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                  <div
                    className="py-1"
                    role="menu"
                    aria-orientation="vertical"
                    aria-labelledby="options-menu"
                  >
                    <button
                      onClick={handleEdit}
                      className="flex items-center gap-2 w-full text-left px-4 py-2 text-sm text-gray-800 hover:bg-[#EFF6FF] hover:text-[#2D2D7E] cursor-pointer"
                      role="menuitem"
                    >
                      <Pencil className="w-4 h-4" /> Edit
                    </button>
                    <button
                      onClick={handleDelete}
                      className="flex items-center gap-2 w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-100 cursor-pointer"
                      role="menuitem"
                    >
                      <Trash className="w-4 h-4" /> Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-gray-600 line-clamp-2 mb-4">
            {dashboard.description}
          </p>
        </div>

        {/* Card Footer */}
        <div className="px-5 py-3 bg-gray-50 border-t border-gray-100">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
                {dashboard.dataset_count} datasets
              </span>
            </div>
            <span className="text-gray-400">Edited {dashboard.updated_at}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
