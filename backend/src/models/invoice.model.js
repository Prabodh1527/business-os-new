import mongoose from "mongoose";

const invoiceItemSchema = new mongoose.Schema({
  inventoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Inventory",
  },
  sku: { type: String, default: "" },
  name: { type: String, required: true },
  description: { type: String, default: "" },
  itemType: {
    type: String,
    enum: ["PRODUCT", "SERVICE", "SUBSCRIPTION"],
    default: "PRODUCT",
  },
  quantity: { type: Number, required: true, default: 1 },
  unitPrice: { type: Number, required: true, default: 0 },
  taxRate: { type: Number, default: 0 },
  total: { type: Number, required: true, default: 0 },
});

const invoiceSchema = new mongoose.Schema(
  {
    tenantId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    sourceAppointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" },
    invoiceNumber: {
      type: String,
      required: true,
    },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
    customer: {
      name: { type: String, required: true },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      taxId: { type: String, default: "" },
    },
    businessType: {
      type: String,
      enum: ["RETAIL", "SERVICE", "B2B", "SUBSCRIPTION"],
      default: "SERVICE",
    },
    items: [invoiceItemSchema],
    subtotal: { type: Number, required: true, default: 0 },
    taxTotal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true, default: 0 },

    stockReleased: { type: Boolean, default: false },
  payments: [{
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, required: true, trim: true, maxlength: 120 },
    paidAt: { type: Date, default: Date.now },
  }],
  amountPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },

    currency: { type: String, default: "INR" },
    paymentMethod: {
      type: String,
      trim: true, maxlength: 120,
      default: "PENDING",
    },
    upiId: { type: String, default: "" },

    status: {
      type: String,
      enum: ["PAID", "PARTIAL", "PENDING", "OVERDUE", "CANCELLED", "REFUNDED"],
      default: "PENDING",
    },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date },
    notes: { type: String, default: "" },
  },
  { timestamps: true, optimisticConcurrency: true }
);

invoiceSchema.methods.receipts = function () {
  const rows = [...this.payments];
  const total = this.amountPaid || (this.status === "PAID" ? this.grandTotal : 0);
  const legacy = Math.round((total - rows.reduce((sum, row) => sum + row.amount, 0)) * 100) / 100;
  if (legacy > 0) rows.push({ amount: legacy, method: this.paymentMethod, paidAt: this.issueDate || this.createdAt });
  return rows;
};

// Auto-calculate balanceDue and status before validation
invoiceSchema.pre("validate", function (next) {
  this.balanceDue = Math.max(0, Math.round((this.grandTotal - this.amountPaid) * 100) / 100);

  if (this.status !== "CANCELLED" && this.status !== "REFUNDED") {
    if (this.balanceDue === 0 && this.grandTotal > 0) {
      this.status = "PAID";
    } else if (this.amountPaid > 0 && this.balanceDue > 0) {
      this.status = "PARTIAL";
    } else if (this.dueDate && new Date() > this.dueDate && this.balanceDue > 0) {
      this.status = "OVERDUE";
    } else {
      this.status = "PENDING";
    }
  }

  next();
});

invoiceSchema.index({tenantId: 1, sourceAppointment: 1}, {unique:true, partialFilterExpression:{sourceAppointment:{$type:"objectId"}}});

// Enforce unique invoice numbers within the same tenant
invoiceSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true });

const Invoice =
  mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);

export default Invoice;