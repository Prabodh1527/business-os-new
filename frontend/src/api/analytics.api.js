import { API_BASE } from "@/config/apiBase";
// frontend/src/api/analytics.api.js


export const fetchDashboardAnalytics = async (token) => {
  const response = await fetch(`${API_BASE}/api/analytics`, {
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch dashboard analytics");
  }

  return response.json();
};