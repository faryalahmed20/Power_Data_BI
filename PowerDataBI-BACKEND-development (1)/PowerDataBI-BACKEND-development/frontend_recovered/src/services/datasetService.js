import apiClient, { extractErrorMessage } from "../utils/apiClient";

/**
 * Dataset Service - Handles all dataset management API calls
 */

/**
 * Upload a new dataset
 * @param {number} businessId - The ID of the business
 * @param {File} file - The dataset file to upload
 * @param {string} datasetTitle - Title for the dataset
 * @param {string} description - Description of the dataset
 * @returns {Promise} - Response with dataset ID and file name
 */
export const uploadDataset = async (
  businessId,
  file,
  datasetTitle,
  description,
) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("dataset_title", datasetTitle);
    formData.append("description", description);

    const response = await apiClient.post(
      `/business/${businessId}/dataset/`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to upload dataset"));
  }
};

/**
 * Get dataset processing status
 * @param {number} businessId - The ID of the business
 * @param {number} datasetId - The ID of the dataset
 * @returns {Promise} - Processing status with ingestion_status field
 */
export const getDatasetStatus = async (businessId, datasetId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dataset/${datasetId}/status/`,
    );
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to fetch dataset status"),
    );
  }
};

/**
 * Retrieve all datasets for a specific business
 * @param {number} businessId - The ID of the business
 * @param {Object} filters - Optional filter parameters
 * @returns {Promise} - Array of datasets with metadata
 */
export const getAllDatasets = async (businessId, filters = {}) => {
  try {
    const params = new URLSearchParams();

    // Add filter parameters if provided
    if (filters.fileName) params.append("file_name", filters.fileName);
    if (filters.dashboard) params.append("dashboard", filters.dashboard);
    if (filters.dashboardName)
      params.append("dashboard_name", filters.dashboardName);
    if (filters.ingestionStatus)
      params.append("ingestion_status", filters.ingestionStatus);
    if (filters.isPreprocessed !== undefined)
      params.append("is_preprocessed", filters.isPreprocessed);
    if (filters.description) params.append("description", filters.description);
    if (filters.createdAtAfter)
      params.append("created_at_after", filters.createdAtAfter);
    if (filters.createdAtBefore)
      params.append("created_at_before", filters.createdAtBefore);
    if (filters.createdAtRange)
      params.append("created_at_range", filters.createdAtRange);
    if (filters.updatedAtAfter)
      params.append("updated_at_after", filters.updatedAtAfter);
    if (filters.updatedAtBefore)
      params.append("updated_at_before", filters.updatedAtBefore);
    if (filters.updatedAtRange)
      params.append("updated_at_range", filters.updatedAtRange);

    const queryString = params.toString();
    const url = queryString
      ? `/business/${businessId}/dataset/?${queryString}`
      : `/business/${businessId}/dataset/`;

    const response = await apiClient.get(url);
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to fetch datasets"));
  }
};

/**
 * Get records/data from a specific dataset
 * @param {number} businessId - The ID of the business
 * @param {number} datasetId - The ID of the dataset
 * @param {number} page - Page number (default: 1)
 * @param {number} pageSize - Number of records per page (default: 100)
 * @returns {Promise} - Records with pagination info
 */
export const getDatasetRecords = async (
  businessId,
  datasetId,
  page = 1,
  pageSize = 100,
) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dataset/${datasetId}/records/`,
      {
        params: {
          page,
          page_size: pageSize,
        },
      },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to fetch dataset records"),
    );
  }
};

/**
 * Delete a dataset
 * @param {number} businessId - The ID of the business
 * @param {number} datasetId - The ID of the dataset to delete
 * @returns {Promise} - Deletion response
 */
export const deleteDataset = async (businessId, datasetId) => {
  try {
    const response = await apiClient.delete(
      `/business/${businessId}/dataset/${datasetId}/`,
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to delete dataset"));
  }
};

/**
 * Update dataset fields
 * @param {number} businessId - The ID of the business
 * @param {number} datasetId - The ID of the dataset
 * @param {Object} updates - Object containing fields to update (dataset_title, description)
 * @returns {Promise} - Update response
 */
export const updateDataset = async (businessId, datasetId, updates) => {
  try {
    const response = await apiClient.patch(
      `/business/${businessId}/dataset/${datasetId}/`,
      updates,
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to update dataset"));
  }
};

/**
 * Get all columns for a dataset
 * @param {number} businessId - The ID of the business
 * @param {number} datasetId - The ID of the dataset
 * @returns {Promise} - Array of { column_name, data_type }
 */
export const getDatasetColumns = async (businessId, datasetId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dataset/${datasetId}/columns/`,
    );
    return response.data;
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || error.message || "Failed to fetch columns",
      data: null,
    };
  }
};
