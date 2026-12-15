import apiClient from '../utils/apiClient';

/**
 * User Service - Handles all user-related API calls
 */

/**
 * Retrieve all available roles
 * @returns {Promise} - Array of roles with their details
 */
export const getRoles = async () => {
  try {
    const response = await apiClient.get('/users/role/');
    return response.data;
  } catch (error) {
    console.error('Error fetching roles:', error);
    throw error;
  }
};
