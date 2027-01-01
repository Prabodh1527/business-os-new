import { API_BASE } from "@/config/apiBase";


const getHeaders = (token) => ({
  "Content-Type": "application/json",
  Authorization: token ? `Bearer ${token}` : "",
});

export const fetchReportSummary = async (token) => {
  const res = await fetch(`${API_BASE}/api/reports/summary`, { headers: getHeaders(token) });
  if (!res.ok) throw new Error("Failed to fetch report summary");
  return res.json();
};
