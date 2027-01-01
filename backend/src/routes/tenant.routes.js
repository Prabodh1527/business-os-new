import Tenant from "../models/Tenant.js";
import express from "express";

import { protect } from "../middleware/auth.middleware.js";

import {
  getMyTenant,
  updateMyTenant,
} from "../controllers/tenant.controller.js";

const router = express.Router();

router.use(protect);

router.get("/me", getMyTenant);
router.put("/me", updateMyTenant);

router.put("/staff-access", async (req, res, next) => {
  const { staffAccess } = req.body;
  if (!Array.isArray(staffAccess) || staffAccess.some(row =>
    !row || typeof row.title !== "string" || !row.title.trim() || !Array.isArray(row.disabled))) {
    return res.status(400).json({ message: "Invalid staff permissions." });
  }
  try {
    const tenant = await Tenant.findOneAndUpdate({ _id: req.tenantId },
      { $set: { staffAccess: staffAccess.map(({ title, disabled }) => ({ title, disabled })) } },
      { new: true, runValidators: true }).select("staffAccess");
    res.json({ success: true, data: tenant.staffAccess });
  } catch (error) { next(error); }
});

export default router;