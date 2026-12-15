import { ArrowLeft, Database } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useContext } from "react";
import { useAuth } from "../../context/AuthContext";
import { BusinessContext } from "../../pages/MainHome";
import { getRoleColor } from "../../utils/rolePermissions";

export default function Header({ dashboardName = "Dashboard", showBackButton = true, dataset = null }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentUserRole } = useContext(BusinessContext);

  const displayName =
    user?.first_name && user?.last_name
      ? `${user.first_name} ${user.last_name}`
      : user?.username || "User";

  const initials =
    user?.first_name && user?.last_name
      ? `${user.first_name[0]}${user.last_name[0]}`.toUpperCase()
      : (user?.username?.[0] || "U").toUpperCase();

  const role = currentUserRole || "Member";

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-40 h-14">
      <div className="px-4 h-full flex items-center justify-between">
        {/* Left Side */}
        <div className="flex items-center gap-3">
          {showBackButton && (
            <button
              onClick={() => navigate("/home/dashboards")}
              className="p-1.5 hover:bg-gray-100 rounded-md transition-colors cursor-pointer text-gray-500 hover:text-gray-700"
              title="Back to Dashboards"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-8 h-8 rounded-md bg-blue-50 flex items-center justify-center">
            <img src="/Icon.svg" alt="Logo" className="w-6 h-6" />
          </div>
          <div className="h-4 w-px bg-gray-200 mx-1"></div>
          <h1 className="text-sm font-semibold" style={{ color: "#2D2D7E" }}>
            {dashboardName}
          </h1>
        </div>

        {/* Centre — Dataset Info */}
        {dataset && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-100 bg-gray-50">
            <Database className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="text-xs font-medium text-gray-700 max-w-40 truncate">{dataset.title}</span>
            <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 tracking-wide">
              {dataset.file_type}
            </span>
            <span className="text-[10px] text-gray-400">·</span>
            <span className="text-xs text-gray-500 whitespace-nowrap">
              {dataset.record_count?.toLocaleString()} rows
            </span>
          </div>
        )}

        {/* Right Side */}
        <div className="flex items-center gap-2">
          {/* User Profile */}
          <div className="flex items-center gap-3 pl-2 border-l border-gray-200 ml-2">
            <div className="flex flex-col items-end">
              <span className="text-xs font-medium text-gray-700">{displayName}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${getRoleColor(role)}`}
              >
                {role}
              </span>
            </div>
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-medium shadow-sm ring-2 ring-white">
              {initials}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
