import express from "express";
import mongoose from "mongoose";
import { protect } from "../middleware/auth.middleware.js";

const File = mongoose.model("WorkspaceFile", new mongoose.Schema({
  tenantId: { type: String, required: true, index: true },
  name: { type: String, required: true, maxlength: 240 },
  category: { type: String, required: true, maxlength: 80 },
  bytes: { type: Buffer, select: false, required: true },
  length: Number,
}, { timestamps: true }));

const router = express.Router();
router.use(protect);
const metadata = file => ({
  id: file._id, name: file.name, category: file.category,
  date: file.createdAt.toISOString().slice(0, 10),
  size: Math.ceil(file.length / 1024) + " KB",
});

router.get("/", async (req, res, next) => {
  try {
    const files = await File.find({ tenantId: req.tenantId }).sort({ createdAt: -1 });
    res.json({ data: files.map(metadata) });
  } catch (error) { next(error); }
});

router.post("/", express.raw({ type: "application/octet-stream", limit: "5mb" }), async (req, res, next) => {
  try {
    const { name, category } = req.query;
    if (typeof name !== "string" || typeof category !== "string" || !Buffer.isBuffer(req.body) ||
        !req.body.length || !name.trim() || !category.trim() || name.length > 240 || category.length > 80) {
      return res.status(400).json({ message: "Choose a non-empty document and category." });
    }
    const file = await File.create({ tenantId: req.tenantId, name, category, bytes: req.body, length: req.body.length });
    res.status(201).json({ data: metadata(file) });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const file = await File.findOne({ tenantId: req.tenantId, _id: req.params.id }).select("+bytes");
    if (!file) return res.status(404).json({ message: "Document not found." });
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "attachment", "Content-Type": "application/octet-stream" });
    res.send(Buffer.from(file.bytes));
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const result = await File.deleteOne({ tenantId: req.tenantId, _id: req.params.id });
    if (!result.deletedCount) return res.status(404).json({ message: "Document not found." });
    res.json({ success: true });
  } catch (error) { next(error); }
});
export default router;
