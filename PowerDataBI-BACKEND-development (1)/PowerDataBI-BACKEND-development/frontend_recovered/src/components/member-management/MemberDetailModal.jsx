import { useState, useEffect, useContext } from "react";
import {
  X,
  Loader2,
  Trash2,
  Save,
  User,
  Mail,
  Calendar,
  Shield,
  Info,
} from "lucide-react";
import {
  canEditMemberDetails,
  canDeleteMembers,
  getRoleColor,
} from "../../utils/rolePermissions";
import { getMemberDetails, updateMember } from "../../services/memberService";
import { getRoles } from "../../services/userService";
import { BusinessContext } from "../../pages/MainHome";

export default function MemberDetailModal({
  isOpen,
  onClose,
  member,
  onUpdate,
  onDelete,
  currentUserRole = "Member",
}) {
  const { currentBusiness } = useContext(BusinessContext);
  const [isEditing, setIsEditing] = useState(false);
  const [role, setRole] = useState("Member"); // Default to Member instead of empty string
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [memberDetails, setMemberDetails] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [roles, setRoles] = useState([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // Fetch member details and roles
  useEffect(() => {
    if (member && isOpen && currentBusiness) {
      // Validate that member has an ID
      if (!member.id) {
        console.warn("Member object missing ID:", member);
        setIsLoadingDetails(false);
        return;
      }

      const fetchMemberDetails = async () => {
        console.log("========== MemberDetailModal Debug ==========");
        console.log("Member object passed to modal:", member);
        console.log("Member.id:", member.id);
        console.log("Member.member_id:", member.member_id);
        console.log("Business ID:", currentBusiness.id);
        console.log("===========================================");

        setIsLoadingDetails(true);
        try {
          const response = await getMemberDetails(
            currentBusiness.id,
            member.id,
          );
          console.log("Member Details API Response:", response);
          if (response.success && response.data) {
            console.log("Setting member details:", response.data);
            setMemberDetails(response.data);
            setRole(response.data.role_name);
            setIsActive(response.data.is_active);
          } else {
            console.warn("API response not successful:", response);
            // Fallback to the member object passed as prop
            setRole(member.role_name || "Member");
            setIsActive(
              member.is_active !== undefined ? member.is_active : true,
            );
          }
        } catch (error) {
          console.error("Error fetching member details:", error);
          // Fallback to the member object passed as prop
          setRole(member.role_name || "Member");
          setIsActive(member.is_active !== undefined ? member.is_active : true);
        } finally {
          setIsLoadingDetails(false);
        }
      };

      fetchMemberDetails();
    }
  }, [member, isOpen, currentBusiness]);

  // Fetch roles when modal opens
  useEffect(() => {
    if (isOpen && canEditMemberDetails(currentUserRole)) {
      const fetchRoles = async () => {
        setIsLoadingRoles(true);
        try {
          const response = await getRoles();
          if (response.success && response.data) {
            setRoles(response.data);
          }
        } catch (err) {
          console.error("Error fetching roles:", err);
        } finally {
          setIsLoadingRoles(false);
        }
      };
      fetchRoles();
    }
  }, [isOpen, currentUserRole]);

  if (!isOpen || !member) return null;

  // Use fetched details if available, otherwise fallback to member prop
  // For email, prefer fetched details, but also accept from member prop
  const displayMember = memberDetails
    ? {
        ...memberDetails,
        member_email:
          memberDetails.member_email || member.member_email || "N/A",
        member_full_name:
          memberDetails.member_full_name ||
          member.member_full_name ||
          "Unknown",
        is_active:
          memberDetails.is_active !== undefined
            ? memberDetails.is_active
            : member.is_active,
        role_name: memberDetails.role_name || member.role_name || "Member",
        joined_at: memberDetails.joined_at || member.joined_at || "N/A",
      }
    : {
        ...member,
        member_email: member.member_email || "N/A",
        member_full_name: member.member_full_name || "Unknown",
        is_active: member.is_active !== undefined ? member.is_active : true,
        role_name: member.role_name || "Member",
        joined_at: member.joined_at || "N/A",
      };

  // Safety check - make sure we have the required fields
  if (
    !displayMember ||
    !displayMember.member_full_name ||
    displayMember.member_full_name === "Unknown"
  ) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-lg font-semibold text-gray-900">Error</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-6">
            <p className="text-red-600">
              Failed to load member details. Please try again.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const canEdit = canEditMemberDetails(currentUserRole);
  const canDelete = canDeleteMembers(currentUserRole);

  const handleSave = async () => {
    if (!currentBusiness || !member?.id) return;

    const roleMatch = roles.find(
      (r) =>
        String(r.group || "").toLowerCase() ===
        String(role || "").toLowerCase(),
    );
    const roleId = roleMatch?.id;

    if (!roleId) {
      setSaveError("Unable to map selected role to role ID.");
      return;
    }

    setSaveError(null);
    setIsSaving(true);
    try {
      const response = await updateMember(currentBusiness.id, member.id, {
        is_active: isActive,
        role_id: roleId,
      });

      if (!response?.success) {
        setSaveError(response?.message || "Failed to update member.");
        return;
      }

      onUpdate({
        ...member,
        role_name: role,
        is_active: isActive,
        role_id: roleId,
      });
      setIsEditing(false);
    } catch (err) {
      console.error("Error updating member:", err);
      setSaveError(err.message || "Failed to update member.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (confirm("Are you sure you want to remove this member?")) {
      setIsDeleting(true);
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000));

      onDelete(member.id);
      setIsDeleting(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            Member Details
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {isLoadingDetails ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xl">
                  {displayMember.member_full_name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .substring(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">
                    {displayMember.member_full_name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        displayMember.is_active
                          ? "bg-green-50 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${displayMember.is_active ? "bg-green-500" : "bg-gray-400"}`}
                      />
                      {displayMember.is_active ? "Active" : "Inactive"}
                    </span>
                    <span className="text-gray-400 text-xs">•</span>
                    <span className="text-gray-500 text-xs">
                      Joined {displayMember.joined_at}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </div>
                    <div
                      className="text-sm font-medium text-gray-900 truncate"
                      title={displayMember.member_email || "N/A"}
                    >
                      {displayMember.member_email &&
                      displayMember.member_email.trim()
                        ? displayMember.member_email
                        : "N/A"}
                    </div>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                      <Shield className="h-3.5 w-3.5" />
                      Role
                    </div>
                    {isEditing ? (
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        disabled={isLoadingRoles}
                        className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      >
                        {isLoadingRoles ? (
                          <option>Loading roles...</option>
                        ) : roles.length === 0 ? (
                          <option>No roles available</option>
                        ) : (
                          roles.map((roleOption) => (
                            <option
                              key={roleOption.id}
                              value={roleOption.group}
                            >
                              {roleOption.group.charAt(0).toUpperCase() +
                                roleOption.group.slice(1)}
                            </option>
                          ))
                        )}
                      </select>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${getRoleColor(displayMember.role_name)}`}
                      >
                        {displayMember.role_name}
                      </span>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="p-4 border border-gray-200 rounded-lg">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        User is active
                      </span>
                    </label>
                  </div>
                )}

                {saveError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {saveError}
                  </div>
                )}
              </div>

              <div className="mt-8 flex items-center justify-between pt-4 border-t border-gray-100">
                {canDelete ? (
                  <button
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="text-red-600 hover:text-red-700 text-sm font-medium flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Remove Member
                  </button>
                ) : (
                  <div></div>
                )}

                <div className="flex gap-3">
                  {isEditing ? (
                    <>
                      <button
                        onClick={() => setIsEditing(false)}
                        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-4 py-2 text-sm font-medium text-white rounded-lg shadow-sm hover:shadow hover:opacity-90 transition-all flex items-center gap-2 disabled:opacity-70 cursor-pointer"
                        style={{ backgroundColor: "#2D2D7E" }}
                      >
                        {isSaving && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Save Changes
                      </button>
                    </>
                  ) : (
                    canEdit && (
                      <button
                        onClick={() => setIsEditing(true)}
                        className="px-4 py-2 text-sm font-medium text-white rounded-lg shadow-sm hover:shadow hover:opacity-90 transition-all cursor-pointer"
                        style={{ backgroundColor: "#2D2D7E" }}
                      >
                        Edit Details
                      </button>
                    )
                  )}
                </div>
              </div>

              {!canEdit && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
                  <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                  <p className="text-sm text-blue-700">
                    You don't have permission to edit member details. Only
                    owners can modify member information.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
