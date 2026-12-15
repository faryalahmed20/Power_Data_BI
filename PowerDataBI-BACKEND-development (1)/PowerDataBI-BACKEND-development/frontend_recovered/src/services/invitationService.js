import apiClient from '../utils/apiClient';

/**
 * Invitation Service
 * Handles invitation token validation and acceptance
 */

const invitationService = {
    /**
     * Validate invitation token
     * @param {string} token - Invitation token from URL
     * @returns {Promise} Response with invitation validity and user info
     */
    validateToken: async (token) => {
        try {
            const response = await apiClient.get(`/business/invitation/validate/?token=${token}`);

            if (response.data.success) {
                return {
                    success: true,
                    data: response.data.data,
                    message: response.data.message,
                };
            } else {
                return {
                    success: false,
                    message: response.data.message,
                    data: response.data.data,
                };
            }
        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to validate invitation token';
            const errorData = error.response?.data?.data;

            return {
                success: false,
                message: errorMessage,
                data: errorData,
            };
        }
    },
};

export default invitationService;
