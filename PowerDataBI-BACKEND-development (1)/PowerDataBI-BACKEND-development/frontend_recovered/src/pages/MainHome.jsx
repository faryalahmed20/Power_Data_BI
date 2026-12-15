import { useState, useRef, useEffect, createContext } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Plus,
  LayoutDashboard,
  Users,
  Database,
  ShoppingCart,
  Calculator,
  FileBarChart,
  BrainCircuit,

  Settings as SettingsIcon,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Building2,
} from "lucide-react";
import { getUserRoleForBusiness } from "../data/mockBusinessData";
import { getRoleColor, canManageMembers } from "../utils/rolePermissions";
import { useAuth } from "../context/AuthContext";
import apiClient from "../utils/apiClient";
import { getAllMembers } from "../services/memberService";


// Create context for current business
export const BusinessContext = createContext();

export default function MainHome({ children }) {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [isBusinessDropdownOpen, setIsBusinessDropdownOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [currentBusiness, setCurrentBusiness] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [isLoadingBusiness, setIsLoadingBusiness] = useState(false);
  const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(true);
  const [currentUserRole, setCurrentUserRole] = useState(null);
  const [currentUserFullName, setCurrentUserFullName] = useState(null);
  const location = useLocation();
  const dropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);

  // Fetch businesses on component mount
  useEffect(() => {
    const fetchBusinesses = async () => {
      try {
        const response = await apiClient.get("/business/");
        if (response.data.success) {
          const fetchedBusinesses = response.data.data.map((business) => {
            console.log("Business data from API:", business); // Debug log
            return {
              id: business.id || business.business_id,
              name: business.business_name,
              industry: business.industry_type,
              logo: business.logo,
              ownerId: business.owner,
              userRole: business.role || business.user_role || null, // Try multiple field names
            };
          });
          setBusinesses(fetchedBusinesses);

          // Check if there's a stored business ID in localStorage
          const storedBusinessId = localStorage.getItem("selectedBusinessId");
          let businessToSet = null;

          if (storedBusinessId) {
            // Try to find the stored business
            businessToSet = fetchedBusinesses.find(
              (b) => b.id.toString() === storedBusinessId,
            );
          }

          // If no stored business or stored business not found, use first business
          if (!businessToSet && fetchedBusinesses.length > 0) {
            businessToSet = fetchedBusinesses[0];
            // Save the first business as the selected one
            localStorage.setItem(
              "selectedBusinessId",
              businessToSet.id.toString(),
            );
          }

          if (businessToSet) {
            setCurrentBusiness(businessToSet);
            // Set the role from the selected business
            if (businessToSet.userRole) {
              console.log("Setting user role:", businessToSet.userRole); // Debug log
              setCurrentUserRole(businessToSet.userRole);
            }
          }
        }
      } catch (error) {
        console.error("Error fetching businesses:", error);
      } finally {
        setIsLoadingBusinesses(false);
      }
    };

    fetchBusinesses();
  }, []);

  // Function to refresh businesses after updates
  const refreshBusinesses = async () => {
    try {
      const response = await apiClient.get("/business/");
      if (response.data.success) {
        const fetchedBusinesses = response.data.data.map((business) => ({
          id: business.id || business.business_id,
          name: business.business_name,
          industry: business.industry_type,
          logo: business.logo,
          ownerId: business.owner,
          userRole: business.role || business.user_role || null, // Try multiple field names
        }));
        setBusinesses(fetchedBusinesses);

        // Update current business if it exists in the new list
        if (currentBusiness) {
          const updatedBusiness = fetchedBusinesses.find(
            (b) => b.id === currentBusiness.id,
          );
          if (updatedBusiness) {
            setCurrentBusiness(updatedBusiness);
            // Also update the role
            if (updatedBusiness.userRole) {
              setCurrentUserRole(updatedBusiness.userRole);
            }
          } else {
            // If current business was deleted, select first available
            if (fetchedBusinesses.length > 0) {
              setCurrentBusiness(fetchedBusinesses[0]);
              localStorage.setItem(
                "selectedBusinessId",
                fetchedBusinesses[0].id.toString(),
              );
              if (fetchedBusinesses[0].userRole) {
                setCurrentUserRole(fetchedBusinesses[0].userRole);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error("Error refreshing businesses:", error);
    }
  };

  // Update role when business changes
  useEffect(() => {
    if (currentBusiness && currentBusiness.userRole) {
      setCurrentUserRole(currentBusiness.userRole);
    }
  }, [currentBusiness]);

  // Handle logout
  const handleLogout = async () => {
    setIsProfileDropdownOpen(false);
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Logout error:", error);
      navigate("/login");
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsBusinessDropdownOpen(false);
      }
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target)
      ) {
        setIsProfileDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const menuItems = [
    {
      icon: LayoutDashboard,
      label: "Manage Dashboards",
      path: "/home/dashboards",
    },
    { icon: Users, label: "Manage Members", path: "/home/members" },
    { icon: Database, label: "Manage Dataset", path: "/home/dataset" },
   
    { icon: SettingsIcon, label: "Business Settings", path: "/home/settings" },
    { icon: ShoppingCart, label: "E-commerce Analytics", path: "/home/ecommerce" },
    { icon: BrainCircuit, label: "CrowdMind AI", path: "/home/crowdmind-ai" },
    {
  icon: Calculator,
  label: "Business Simulator",
  path: "/home/business-simulator",
    },
    {
  icon: FileBarChart,
  label: "Automated Report Generator",
  path: "/home/automated-reports",
},
  ];

  const isActive = (path) => location.pathname === path;

  // Handle business switching with loading state
  const handleBusinessSwitch = (business) => {
    if (business.id === currentBusiness.id) {
      setIsBusinessDropdownOpen(false);
      return;
    }

    setIsBusinessDropdownOpen(false);
    setCurrentBusiness(business);
    // Save selected business to localStorage
    localStorage.setItem("selectedBusinessId", business.id.toString());
  };

  return (
    <BusinessContext.Provider
      value={{
        currentBusiness,
        isLoadingBusiness,
        currentUserRole,
        refreshBusinesses,
      }}
    >
      {/* If children are passed, render only them (for Dashboard) */}
      {children}

      {/* Otherwise render the full layout with sidebar (for MainHome routes) */}
      {!children && (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex flex-col">
          {/* Top Header with Business Dropdown - Simplified */}
          <header className="bg-white border-b border-gray-200 py-3 px-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* Application Logo and Name */}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-md bg-blue-50 flex items-center justify-center">
                    <img src="/Icon.svg" alt="Power Data BI Logo" className="w-6 h-6" />
                  </div>
                  <span
                    className="text-base font-semibold"
                    style={{ color: "#2D2D7E" }}
                  >
                    Power Data BI
                  </span>
                </div>

                {/* Divider */}
                <div className="h-8 w-px bg-gray-300"></div>

                {/* Business Dropdown - Compact */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() =>
                      setIsBusinessDropdownOpen(!isBusinessDropdownOpen)
                    }
                    disabled={isLoadingBusinesses}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {/* Business Logo or Icon - Larger size */}
                    {isLoadingBusinesses ? (
                      <>
                        <div className="w-6 h-6 rounded bg-gray-200 animate-pulse flex-shrink-0"></div>
                        <span className="text-sm font-medium text-gray-400">
                          Loading...
                        </span>
                      </>
                    ) : currentBusiness ? (
                      <>
                        {currentBusiness.logo ? (
                          <img
                            src={currentBusiness.logo}
                            alt={currentBusiness.name}
                            className="w-6 h-6 rounded object-cover flex-shrink-0"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
                            <Building2
                              className="w-4 h-4"
                              style={{ color: "#1EA7DE" }}
                            />
                          </div>
                        )}
                        <span
                          className="text-sm font-medium"
                          style={{ color: "#2D2D7E" }}
                        >
                          {currentBusiness.name}
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
                          <Building2
                            className="w-4 h-4"
                            style={{ color: "#1EA7DE" }}
                          />
                        </div>
                        <span
                          className="text-sm font-medium"
                          style={{ color: "#2D2D7E" }}
                        >
                          No Business
                        </span>
                      </>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${isBusinessDropdownOpen ? "rotate-180" : ""
                        }`}
                      style={{ color: "#1EA7DE" }}
                    />
                  </button>

                  {/* Dropdown Menu - Cleaner */}
                  {isBusinessDropdownOpen && (
                    <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                      {/* Add New Business Button */}
                      <button
                        onClick={() => {
                          setIsBusinessDropdownOpen(false);
                          navigate("/business-setup");
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center gap-2 border-b border-gray-100 cursor-pointer"
                      >
                        <Plus
                          className="h-3.5 w-3.5"
                          style={{ color: "#1EA7DE" }}
                        />
                        <span
                          className="text-xs font-medium"
                          style={{ color: "#1EA7DE" }}
                        >
                          Add Another Business
                        </span>
                      </button>

                      {/* Business List */}
                      <div className="max-h-60 overflow-y-auto">
                        {businesses.length === 0 ? (
                          <div className="px-3 py-4 text-center text-xs text-gray-500">
                            No businesses yet. Create one to get started!
                          </div>
                        ) : (
                          businesses.map((business) => (
                            <button
                              key={business.id}
                              onClick={() => handleBusinessSwitch(business)}
                              className={`w-full px-3 py-2 text-left hover:bg-gray-50 text-xs cursor-pointer flex items-center gap-2 ${currentBusiness?.id === business.id
                                  ? "font-medium"
                                  : ""
                                }`}
                              style={{
                                color:
                                  currentBusiness?.id === business.id
                                    ? "#2D2D7E"
                                    : "#4B5563",
                                backgroundColor:
                                  currentBusiness?.id === business.id
                                    ? "#EFF6FF"
                                    : "transparent",
                              }}
                            >
                              {/* Business Logo or Icon */}
                              {business.logo ? (
                                <img
                                  src={business.logo}
                                  alt={business.name}
                                  className="w-5 h-5 rounded object-cover flex-shrink-0"
                                />
                              ) : (
                                <div className="w-5 h-5 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
                                  <Building2
                                    className="w-3 h-3"
                                    style={{ color: "#1EA7DE" }}
                                  />
                                </div>
                              )}
                              <span className="truncate">{business.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* User Profile */}
              <div className="relative" ref={profileDropdownRef}>
                <button
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  className="flex items-center gap-3 pl-4 border-l border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                >
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-medium text-gray-700">
                      {currentUserFullName || (user?.first_name && user?.last_name)
                        ? `${user?.first_name} ${user?.last_name}`
                        : user?.username || "User"}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${getRoleColor(currentUserRole || "Member")}`}
                    >
                      {currentUserRole || "Member"}
                    </span>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-medium shadow-sm ring-2 ring-white">
                    {currentUserFullName
                      ? currentUserFullName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()
                      : (user?.first_name?.[0] || "U") +
                      (user?.last_name?.[0] || "")}
                  </div>
                </button>

                {/* Profile Dropdown Menu */}
                {isProfileDropdownOpen && (
                  <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                    {/* Personal Settings */}
                    <button
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        navigate("/home/personal-settings");
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-gray-50 flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <SettingsIcon className="h-4 w-4 text-gray-600" />
                      <span className="text-sm text-gray-700">
                        Personal Settings
                      </span>
                    </button>

                    <div className="border-t border-gray-100 my-1" />

                    {/* Logout */}
                    <button
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left hover:bg-red-50 flex items-center gap-3 cursor-pointer transition-colors text-red-600"
                    >
                      <LogOut className="h-4 w-4" />
                      <span className="text-sm font-medium">Logout</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Area with Sidebar */}
          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar - Minimalist OpenAI Style */}
            <aside
              className={`bg-white border-r border-gray-200 flex flex-col transition-all duration-300 ease-in-out ${isSidebarCollapsed ? "w-16" : "w-56"
                }`}
            >
              {/* Toggle Button */}
              <div
                className={`p-3 flex ${isSidebarCollapsed ? "justify-center" : "justify-end"}`}
              >
                <button
                  onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                  className="p-1.5 hover:bg-gray-100 rounded-md text-gray-500 transition-colors cursor-pointer"
                  title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                >
                  {isSidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Navigation Menu */}
              <nav className="flex-1 px-3 space-y-1">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);

                  // Hide Manage Members for Analyst role
                  if (
                    item.path === "/home/members" &&
                    !canManageMembers(currentUserRole)
                  ) {
                    return null;
                  }

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors relative group ${active
                          ? "bg-blue-50 text-gray-900 font-medium"
                          : "text-gray-700 hover:bg-gray-50"
                        } ${isSidebarCollapsed ? "justify-center px-2" : ""}`}
                      title={isSidebarCollapsed ? item.label : ""}
                    >
                      {/* Left border indicator for active state */}
                      {active && (
                        <div
                          className="absolute left-0 top-1 bottom-1 w-0.5 rounded-r"
                          style={{ backgroundColor: "#2D2D7E" }}
                        />
                      )}
                      <Icon
                        className="h-4 w-4 flex-shrink-0"
                        style={{ color: active ? "#2D2D7E" : "#6B7280" }}
                      />

                      {!isSidebarCollapsed && (
                        <span className="text-sm whitespace-nowrap overflow-hidden transition-opacity duration-200">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </aside>

            {/* Content Area - Renders child routes */}
            <main className="flex-1 overflow-auto">
              <Outlet />
            </main>
          </div>
        </div>
      )}
    </BusinessContext.Provider>
  );
}
