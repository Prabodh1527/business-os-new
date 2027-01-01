import { useEffect, useState } from "react";
import API from "@/api/axios";
import { useAuth } from "@/context/AuthContext";

export function useMasterOptions(type) {
  const { token } = useAuth();
  const [names, setNames] = useState([]);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    API.get("/masters", { params: { type }, signal: controller.signal })
      .then(({ data }) => setNames(data.masters.map(row => row.name)))
      .catch(error => { if (!controller.signal.aborted) console.warn("Could not load", type, error.message); });
    return () => controller.abort();
  }, [token, type]);
  return names;
}

export function useAppointmentStatuses() {
  const names = useMasterOptions("Appointment Status");
  const values = names.map(name => name.toUpperCase().replace(/\s+/g, "_"));
  return [...new Set(["SCHEDULED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", ...values])];
}
