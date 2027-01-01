import Master from "../models/Master.js";

// Seed configuration only. Never create business records or revive retired options.
const defaults = {
  "Customer Segment": ["Individual", "Business"],
  "Payment Method": ["Cash", "Card", "Bank Transfer", "UPI"],
  "Product Category": ["General"],
  "Expense Category": ["General", "Supplies", "Travel"],
  "Units of Measurement": ["Each", "Box", "Kilogram", "Litre"],
  "Employee Role": ["Staff"],
  Departments: ["Operations"],
  "Task Priority": ["Low", "Medium", "High"],
  "Leave Type": ["Casual Leave", "Sick Leave", "Unpaid Leave"],
  "Supplier Category": ["General"],
  Tax: ["No tax"],
};

export async function addDefaults(tenantId) {
  const operations = Object.entries(defaults).flatMap(([type, names]) =>
    names.map(name => ({ updateOne: {
      filter: { tenantId: String(tenantId), type, name },
      collation: { locale: "en", strength: 2 },
      update: { $setOnInsert: { isActive: true, value: type === "Tax" ? 0 : null, createdAt: new Date(), updatedAt: new Date() } },
      upsert: true, timestamps: false,
    }})));
  const result = await Master.bulkWrite(operations);
  return result.upsertedCount;
}
