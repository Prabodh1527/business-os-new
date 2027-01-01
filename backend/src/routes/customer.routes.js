import Appointment from "../models/appointment.model.js";
import Invoice from "../models/invoice.model.js";
import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { attachTenantDB } from "../middleware/tenant.middleware.js";
import Customer from "../models/customer.model.js";

const router = express.Router();

// 1. Guard all customer routes
router.use(protect, attachTenantDB);

// 2. GET ALL CUSTOMERS
router.get("/", async (req, res) => {
  try {
    const customers = await Customer.find({ tenantId: req.tenantId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: customers.length,
      customers,
      data: customers,
    });
  } catch (error) {
    console.error("❌ Error fetching customers:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve customers.",
    });
  }
});

// 3. GET SINGLE CUSTOMER
router.get("/:id", async (req, res) => {
  try {
    const customer = await Customer.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const scope = {tenantId:req.tenantId,customerId:customer._id};
    const [appointments,invoices] = await Promise.all([
      Appointment.find(scope).select("service date time status").sort({date:-1}).limit(20).lean(),
      Invoice.find(scope).select("invoiceNumber issueDate status grandTotal balanceDue currency").sort({issueDate:-1}).limit(20).lean(),
    ]);
    return res.status(200).json({
      success: true,
      history:{appointments,invoices},
      customer,
      data: customer,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

async function validateContact(req, res, next) {
  try {
    const {phone, email} = req.body;
    const digits = String(phone || "").replace(/\D/g, "");
    if ((phone && (!/^[+()\d. -]+$/.test(phone) || digits.length < 6 || digits.length > 15)) ||
        (email && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email))) {
      return res.status(400).json({success:false, message:"Enter a valid email and a phone number with 6 to 15 digits."});
    }
    const matches = [];
    if (digits) matches.push({phone: new RegExp("^\\D*" + digits.split("").join("\\D*") + "\\D*$")});
    if (email) matches.push({email:email.trim().toLowerCase()});
    if (matches.length && await Customer.exists({tenantId:req.tenantId, $or:matches,
        ...(req.params.id ? {_id:{$ne:req.params.id}} : {})})) {
      return res.status(409).json({success:false,message:"That phone or email already belongs to a customer. Search the directory to edit their record."});
    }
    next();
  } catch (error) { next(error); }
}

// 4. CREATE NEW CUSTOMER
router.post("/", validateContact, async (req, res) => {
  try {
    const { name, email, phone, company, address, notes, status } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required",
      });
    }

    const newCustomer = await Customer.create({
      tenantId: req.tenantId,
      name,
      email: email || "",
      phone: phone || "",
      company: company || "",
      segment: req.body.segment || "",
      address: address || {},
      notes: notes || "",
      status: status || "ACTIVE",
    });

    return res.status(201).json({
      success: true,
      message: "Customer created successfully",
      customer: newCustomer,
      data: newCustomer,
    });
  } catch (error) {
    console.error("❌ Error creating customer:", error);
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

// 5. UPDATE CUSTOMER
router.put("/:id", validateContact, async (req, res) => {
  try {
    const updated = await Customer.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId },
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Customer updated successfully",
      customer: updated,
      data: updated,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

// 6. DELETE CUSTOMER
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Customer.findOneAndDelete({
      _id: req.params.id,
      tenantId: req.tenantId,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;