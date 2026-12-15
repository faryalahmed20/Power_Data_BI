// Role-based permission utilities

/**
 * Normalize role name to title case (owner -> Owner)
 */
const normalizeRole = (role) => {
  if (!role) return "Member";
  const lowerRole = role.toLowerCase();
  return lowerRole.charAt(0).toUpperCase() + lowerRole.slice(1);
};

/**
 * Get the color classes for role badges (matches ManageMembers.jsx)
 */
export const getRoleColor = (role) => {
  const normalized = normalizeRole(role);
  const roleColors = {
    Owner: "bg-purple-100 text-purple-700",
    Partner: "bg-blue-100 text-blue-700",
    Analyst: "bg-green-100 text-green-700",
    Member: "bg-gray-100 text-gray-700",
  };
  return roleColors[normalized] || "bg-gray-100 text-gray-700";
};

/**
 * Check if a role can access the member management page
 */
export const canManageMembers = (role) => {
  const normalized = normalizeRole(role);
  // Only Analyst cannot manage members
  return normalized !== "Analyst";
};

/**
 * Check if a role can edit member details
 */
export const canEditMemberDetails = (role) => {
  const normalized = normalizeRole(role);
  // Only Owner can edit member details
  return normalized === "Owner";
};

/**
 * Check if a role can delete members
 */
export const canDeleteMembers = (role) => {
  const normalized = normalizeRole(role);
  // Only Owner can delete members
  return normalized === "Owner";
};

/**
 * Check if a role can change business settings
 */
export const canChangeBusinessSettings = (role) => {
  const normalized = normalizeRole(role);
  // Only Owner can change business settings
  return normalized === "Owner";
};

/**
 * Check if a role can add new members
 */
export const canAddMembers = (role) => {
  const normalized = normalizeRole(role);
  // Owner and Partner can add members, Analyst cannot
  return normalized === "Owner" || normalized === "Partner";
};

/**
 * Determine invitation status based on expiration and usage
 * @param {object} invitation - Invitation object with expires_at and is_used properties
 * @returns {object} - Status object with status, label, and color
 */
export const getInvitationStatus = (invitation) => {
  if (!invitation) {
    return { status: 'pending', label: 'Pending', color: 'text-amber-600' };
  }

  // Check if invitation has been used/accepted
  if (invitation.is_used) {
    return { status: 'accepted', label: 'Accepted', color: 'text-green-600' };
  }

  // Check if invitation has expired
  if (invitation.expires_at) {
    const expiryDate = new Date(invitation.expires_at);
    const now = new Date();
    
    if (now > expiryDate) {
      return { status: 'expired', label: 'Expired', color: 'text-red-600' };
    }
  }

  // Otherwise it's pending
  return { status: 'pending', label: 'Pending', color: 'text-amber-600' };
};
