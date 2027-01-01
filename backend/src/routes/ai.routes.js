import { getEmployeeIdentity, employeeAssignmentFilter } from "../utils/employeeIdentity.js";
import Task from "../models/task.model.js";
import Appointment from "../models/appointment.model.js";
import Leave from "../models/leave.model.js";
import Attendance from "../models/attendance.model.js";
import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { attachTenantDB } from "../middleware/tenant.middleware.js";
import Tenant from "../models/Tenant.js";
import {
  getDetailedBusinessSnapshot,
  calculateBusinessHealth,
  generateEvidenceBackedInsights,
  generatePredictiveForecasts,
  generatePrioritizedRecommendations,
} from "../services/businessAnalyst.service.js";
import {
  identifyRequiredTools,
  executeToolsForTenant,
} from "../services/modelTools.service.js";
import { ModelProviderService } from "../services/modelProvider.service.js";

const router = express.Router();
router.use(protect, attachTenantDB);

// ==========================================
// 1. GET /api/ai/health
// Business Health Analysis with 4 Pillars & Breakdown
// ==========================================
router.get("/health", async (req, res) => {
  try {
    const { metrics } = await getDetailedBusinessSnapshot(req.tenantId);
    const health = calculateBusinessHealth(metrics);

    return res.status(200).json({
      success: true,
      data: {
        score: health.score,
        overallScore: health.score,
        status: health.status,
        summary: health.summary,
        pillars: health.pillars,
        categories: health.pillars.map((p) => ({
          title: p.name,
          score: `${p.percent}%`,
          description: p.factors[0] || "Operating within benchmark ranges.",
          factors: p.factors,
        })),
        recommendations: generatePrioritizedRecommendations(metrics).map((r) => r.suggestedAction),
        metrics,
      },
    });
  } catch (error) {
    console.error("❌ AI Health Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 2. GET /api/ai/insights
// Automated Evidence-Backed Discovery
// ==========================================
router.get("/insights", async (req, res) => {
  try {
    const { metrics } = await getDetailedBusinessSnapshot(req.tenantId);
    const health = calculateBusinessHealth(metrics);
    const insights = generateEvidenceBackedInsights(metrics);
    const predictions = generatePredictiveForecasts(metrics);
    const recommendations = generatePrioritizedRecommendations(metrics);

    return res.status(200).json({
      success: true,
      data: {
        insights,
        predictions,
        recommendations,
        health,
        stats: metrics,
      },
      insights,
      predictions,
      recommendations,
    });
  } catch (error) {
    console.error("❌ AI Insights Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 3. GET /api/ai/predictions
// Dedicated Forecasts & Projections
// ==========================================
router.get("/predictions", async (req, res) => {
  try {
    const { metrics } = await getDetailedBusinessSnapshot(req.tenantId);
    const predictions = generatePredictiveForecasts(metrics);

    return res.status(200).json({
      success: true,
      data: predictions,
      predictions,
    });
  } catch (error) {
    console.error("❌ AI Predictions Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 4. GET /api/ai/recommendations
// Prioritized Action Plans
// ==========================================
router.get("/recommendations", async (req, res) => {
  try {
    const { metrics } = await getDetailedBusinessSnapshot(req.tenantId);
    const recommendations = generatePrioritizedRecommendations(metrics);

    return res.status(200).json({
      success: true,
      data: recommendations,
      recommendations,
    });
  } catch (error) {
    console.error("❌ AI Recommendations Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ==========================================
// 5. POST /api/ai/chat
// Natural-Language Model-Powered AI Assistant with Tool Execution
// ==========================================
router.post("/chat", async (req, res) => {
  try {
    const { message, conversationHistory = [] } = req.body;
    if (!message?.trim()) {
      return res.status(400).json({ success: false, message: "Question query is required." });
    }

    const identity = await getEmployeeIdentity(req);
    if (identity) {
      const tenantId = req.tenantId;
      const self = { tenantId, employeeId: identity.employeeId };
      const category = /leave|holiday|vacation/i.test(message) ? "Leave"
        : /attendance|clock|hours/i.test(message) ? "Attendance"
        : /task|to.do/i.test(message) ? "Tasks"
        : /appointment|visit|schedule/i.test(message) ? "Appointments" : null;
      const queries = {
        Tasks: Task.find({ tenantId, ...employeeAssignmentFilter(identity) }).select("title dueDate status").sort({ dueDate: 1 }),
        Appointments: Appointment.find({ tenantId, employee: { $in: [identity.employeeId, identity.email, identity.assignmentName].filter(Boolean) }, date: { $gte: new Date().toISOString().slice(0, 10) } }).select("date time service status").sort({ date: 1, time: 1 }),
        Leave: Leave.find(self).select("type from to status").sort({ from: -1 }),
        Attendance: Attendance.find(self).select("date checkIn checkOut status").sort({ date: -1 }),
      };
      let reply = "I can show your tasks, upcoming appointments, leave requests or attendance. Ask your manager about business policies.";
      const permission = { Tasks: "tasks", Leave: "leaves", Appointments: "schedule", Attendance: "attendance" }[category];
      if (category && !req.disabled.includes(permission)) {
        const records = await queries[category].limit(10).select("-_id").lean();
        reply = category + " (up to 10 records)\n" + (records.map(row => Object.entries(row).map(([key, value]) => key + ": " + value).join(" · ")).join("\n") || "No matching records.");
      }
      return res.json({ success: true, reply, provider: "personal records" });
    }
    const tenant = await Tenant.findById(req.tenantId);

    // 1. Identify which authoritative tools are needed
    const toolNames = identifyRequiredTools(message.trim());

    // 2. Execute tools securely on backend
    const toolData = await executeToolsForTenant(toolNames, req.tenantId);

    // 3. Delegate to Model Provider (Gemini / Ollama / Builtin)
    const result = await ModelProviderService.generateContextualAnswer({
      tenant,
      tenantId: req.tenantId,
      userQuery: message.trim(),
      toolData,
      conversationHistory,
    });

    return res.status(200).json({
      success: true,
      reply: result.text,
      message: result.text,
      provider: result.provider,
      toolsUsed: toolNames,
      notice: result.failureNotice,
    });
  } catch (error) {
    console.error("❌ AI Chat Error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
