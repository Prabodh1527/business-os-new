import Master from "../models/Master.js";

// Legacy tenant services are only used before the first master is configured.
// Inactive records must suppress fallback, including after clearing the catalogue.
export async function bookingServices(tenant) {
  const entries = await Master.find({ tenantId: String(tenant._id), type: "Services" }).sort({ name: 1 }).lean();
  const rows = entries.length ? entries.filter(entry => entry.isActive) : tenant.bookingServices || [];
  return rows.map(row => ({
    id: String(row._id || row.name),
    name: row.name,
    duration: Number(row.value?.duration ?? row.duration) || 30,
    price: Number(row.value?.price ?? row.price) || 0,
    category: row.value?.category || "",
    description: row.details || row.description || "",
  }));
}
