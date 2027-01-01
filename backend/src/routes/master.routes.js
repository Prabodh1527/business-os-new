import { mailFailure } from "../services/mail.js";
import { addDefaults } from "../services/masterDefaults.js";
import express from "express";

import { protect } from "../middleware/auth.middleware.js";

import {
  getMasters,
  createMaster,
  updateMaster,
  deleteMaster,
} from "../controllers/master.controller.js";

const router = express.Router();

// ==========================================
// PROTECT ALL MASTER ROUTES
// ==========================================
router.use(protect);
router.post("/defaults", async (req, res, next) => {
  try { res.json({ success: true, added: await addDefaults(req.tenantId) }); }
  catch (error) { next(error); }
});

// ==========================================
// CLEAR ALL MASTERS (WIPE DATA)
// DELETE /api/masters/clear-all
// ==========================================
async function clearMasters(req, res, next) {
  try {
    const Master = (await import("../models/Master.js")).default;
    const result = await Master.updateMany({ tenantId: req.tenantId, isActive: true }, { $set: { isActive: false } });
    res.json({ success: true, message: "Master entries deactivated.", deletedCount: result.modifiedCount });
  } catch (error) {
    next(error);
  }
}
router.route("/clear-all").delete(clearMasters).post(clearMasters);

// ==========================================
// MASTER COLLECTION
// GET  /api/masters
// POST /api/masters
// ==========================================
router
  .route("/")
  .get(getMasters)
  .post(createMaster);

// ==========================================
// SINGLE MASTER
// PATCH  /api/masters/:id
// DELETE /api/masters/:id
// ==========================================
router
  .route("/:id")
  .patch(updateMaster)
  .delete(deleteMaster);

// ==========================================
// SEND CELEBRATION GREETING (EMAIL / WHATSAPP TEMPLATE)
// POST /api/masters/send-greeting
// ==========================================
router.post("/send-greeting", async (req, res) => {
  try {
    const { sendCelebrationEmail } = await import("../utils/email.js");
    const Employee = (await import("../models/employee.model.js")).default;
    const Tenant = (await import("../models/Tenant.js")).default;

    const {
      employeeId,
      occasion = "BIRTHDAY",
      message = "",
      photoUrl = "",
    } = req.body;

    const employee = typeof employeeId === "string" && /^[a-f\d]{24}$/i.test(employeeId)
      ? await Employee.findOne({ _id: employeeId, tenantId: req.tenantId }) : null;
    if (!employee?.email) return res.status(400).json({ success: false, message: "Choose a workspace employee with an email address." });
    const { email: recipientEmail, name: recipientName } = employee;

    let companyName = "Business OS";
    if (req.tenantId) {
      const tenant = await Tenant.findById(req.tenantId);
      if (tenant?.companyName) {
        companyName = tenant.companyName;
      }
    }

    await sendCelebrationEmail({
      to: recipientEmail,
      employeeName: recipientName || "Team Member",
      companyName,
      occasion,
      message,
      photoUrl,
    });

    return res.status(200).json({
      success: true,
      message: `Mail server accepted the greeting for ${recipientName}.`,
    });
  } catch (error) {
    return mailFailure(res, error);
  }
});

export default router;