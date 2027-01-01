import Inventory from "../models/inventory.model.js";
import { notifyInventoryAlert } from "./telegramNotifier.service.js";

const invalid = message => Object.assign(new Error(message), { status: 400 });

export function validateLines(items, discount) {
  if (!Array.isArray(items) || !items.length || items.some(item =>
    !item || !(item.name || item.description)?.trim() ||
    !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
    !Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) < 0 ||
    !Number.isFinite(Number(item.taxRate ?? 0)) || Number(item.taxRate ?? 0) < 0 || Number(item.taxRate) > 100 ||
    (item.inventoryId && !/^[a-f0-9]{24}$/i.test(String(item.inventoryId)))
  )) throw invalid("Check line names, quantities, prices and tax rates.");
  if (!Number.isFinite(Number(discount)) || Number(discount) < 0) throw invalid("Check the discount.");
}

function adjust(tenantId, id, delta) {
  const filter = { tenantId, _id: id };
  if (delta < 0) filter.quantity = { $gte: -delta };
  return Inventory.findOneAndUpdate(filter, [
    { $set: { quantity: { $add: ["$quantity", delta] } } },
    { $set: {
      stockQuantity: "$quantity",
      status: { $cond: [
        { $lte: ["$quantity", 0] }, "OUT_OF_STOCK",
        { $cond: [{ $lte: ["$quantity", "$minStockThreshold"] }, "LOW_STOCK", "IN_STOCK"] },
      ] },
    } },
  ], { new: true });
}

// Reserve only the net quantity of explicitly linked products. Undo earlier
// reservations if a subsequent line or the optimistic document write fails.
export async function saveWithStock(document, previous, remove = false) {
  const incoming = document.constructor.modelName === "PurchaseOrder";
  const { tenantId } = document;
  const changes = new Map();
  function collect(rows, sign) {
    for (const row of rows) {
      if (!row.inventoryId) continue;
      const key = String(row.inventoryId);
      changes.set(key, (changes.get(key) || 0) + sign * row.quantity);
    }
  }
  collect(previous, incoming ? -1 : 1);
  if (!remove) {
    if (!incoming && (document.grandTotal < document.amountPaid || document.grandTotal < 0)) {
      throw invalid("The total must cover payments already received.");
    }
    await document.validate();
    if (!incoming) document.stockReleased = ["CANCELLED", "REFUNDED"].includes(document.status);
    if (incoming ? document.status === "Received" : !document.stockReleased) collect(document.items, incoming ? 1 : -1);
  }
  const applied = [];
  try {
    for (const [id, delta] of changes) {
      if (!delta) continue;
      const product = await adjust(tenantId, id, delta);
      if (!product) throw invalid("A linked product is unavailable or has insufficient stock.");
      applied.push({ product, delta });
    }
    if (remove) {
      const result = await document.constructor.deleteOne({ tenantId, _id: document._id, __v: document.__v });
      if (!result.deletedCount) throw invalid("Record changed. Refresh and try again.");
    } else {
      await document.save();
    }
  } catch (error) {
    for (const { product, delta } of applied.reverse()) {
      if (!await adjust(tenantId, product._id, -delta)) {
        console.error("Stock reconciliation required", tenantId, product._id, -delta);
      }
    }
    throw error;
  }
  for (const { product, delta } of applied) {
    if (delta < 0 && product.quantity <= product.minStockThreshold) {
      notifyInventoryAlert({ tenantId, item: product, eventType: product.status }).catch(() => {});
    }
  }
}
