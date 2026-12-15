import apiClient, { extractErrorMessage } from "../utils/apiClient";

/**
 * Member Service - Handles all member management API calls
 */

/**
 * Retrieve all members for a specific business
 * @param {number} businessId - The ID of the business
 * @returns {Promise} - Array of members with their roles and details
 */
export const getAllMembers = async (businessId) => {
  try {
    const response = await apiClient.get(`/business/${businessId}/member/`);
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to fetch members"));
  }
};

/**
 * Retrieve details of a specific member
 * @param {number} businessId - The ID of the business
 * @param {number} memberId - The ID of the member
 * @returns {Promise} - Specific member details including email and profile image
 */
export const getMemberDetails = async (businessId, memberId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/member/${memberId}/`,
    );
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to fetch member details"),
    );
  }
};

/**
 * Update a specific member
 * @param {number} businessId - The ID of the business
 * @param {number} memberId - The ID of the member
 * @param {Object} payload - Update payload (e.g. { is_active, role_id })
 * @returns {Promise} - Updated member response
 */
export const updateMember = async (businessId, memberId, payload) => {
  try {
    const response = await apiClient.put(
      `/business/${businessId}/member/${memberId}/`,
      payload,
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to update member"));
  }
};

/**
 * Send invitation to a member
 * @param {number} businessId - The ID of the business
 * @param {string} email - Email address to invite
 * @param {number} roleId - Role ID for the invited member
 * @returns {Promise} - Invitation response with token and invitation ID
 */
export const sendInvitation = async (businessId, email, roleId) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/invitation/send/`,
      {
        email: email,
        role_id: roleId,
      },
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to send invitation"));
  }
};

/**
 * Retrieve all invitations for a specific business
 * @param {number} businessId - The ID of the business
 * @returns {Promise} - Array of invitations with their details
 */
export const getInvitations = async (businessId) => {
  try {
    const response = await apiClient.get(`/business/${businessId}/invitation/`);
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to fetch invitations"));
  }
};

/**
 * Retrieve details of a specific invitation
 * @param {number} businessId - The ID of the business
 * @param {number} invitationId - The ID of the invitation to get details for
 * @returns {Promise} - Specific invitation details including expiry and creation dates
 */
export const getInvitationDetails = async (businessId, invitationId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/invitation/${invitationId}/`,
    );
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to fetch invitation details"),
    );
  }
};

/**
 * Check token validity
 * @param {string} token - The invitation token to check
 * @returns {Promise} - Token validation response
 */
export const checkToken = async (token) => {
  try {
    const response = await apiClient.get(`/business/invitation/validate/`, {
      params: { token: token },
    });
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to validate invitation token"),
    );
  }
};
