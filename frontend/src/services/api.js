import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:4321/api";

const TOKEN_STORAGE_KEY = "personal_tracker_token";

export const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);
export const setStoredToken = (token) =>
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
export const clearStoredToken = () =>
  localStorage.removeItem(TOKEN_STORAGE_KEY);

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  // Free backend hosting sleeps when idle and can take about a minute to wake up
  timeout: 90000,
});

// Automatically attach the JWT token to every outgoing request
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize API errors so components always get a readable message
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && getStoredToken()) {
      clearStoredToken();
      window.dispatchEvent(new Event("personal-tracker:unauthorized"));
    }

    const responseData = error.response?.data;
    let message = "Something went wrong. Please try again.";

    if (responseData?.errors && Array.isArray(responseData.errors)) {
      message = responseData.errors.join(", ");
    } else if (responseData?.error) {
      message = responseData.error;
    } else if (!error.response) {
      message = `Unable to reach the Rails server (${API_BASE_URL}). Please make sure the backend is running.`;
    }

    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status;
    normalizedError.data = responseData;
    return Promise.reject(normalizedError);
  }
);

export default api;
