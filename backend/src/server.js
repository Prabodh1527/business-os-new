import "dotenv/config";

import express from "express";
import cors from "cors";
// Database connection
import connectDB from "./config/db.js";
import { createTransporter } from "./utils/email.js";

// Import route handlers
import fileRoutes from "./routes/file.routes.js";
import authRoutes from "./routes/auth.routes.js";
import invoiceRoutes from "./routes/invoice.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import employeeRoutes from "./routes/employee.routes.js";
import masterRoutes from "./routes/master.routes.js";
import tenantRoutes from "./routes/tenant.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import supplierRoutes from "./routes/supplier.routes.js";
import purchaseOrderRoutes from "./routes/purchaseOrder.routes.js";
import attendanceRoutes from "./routes/attendance.routes.js";
import leaveRoutes from "./routes/leave.routes.js";
import payrollRoutes from "./routes/payroll.routes.js";
import taskRoutes from "./routes/task.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import reportRoutes from "./routes/report.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import auditLogRoutes from "./routes/auditLog.routes.js";
import telegramRoutes from "./routes/telegram.routes.js";
import whatsappRoutes from "./routes/whatsapp.routes.js";
import publicBookingRoutes from "./routes/publicBooking.routes.js";
import { initializeConnectedTelegramBots } from "./services/telegramBot.service.js";
import { startTelegramScheduler } from "./services/telegramScheduler.service.js";

// Connect to Master MongoDB is handled in startServer()

export const app = express();
const PORT = Number(process.env.PORT || 5000);

// ==========================================
// CORS
// ==========================================
app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
        .split(",").map(value => value.trim());
      callback(null, !origin || allowed.includes(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "x-tenant-id",
      "x-tenant-db",
    ],
  })
);


app.use(express.json({ limit: "2mb", verify(req, res, buffer) {
  if (req.path.includes("/whatsapp/webhook/")) req.rawBody = buffer;
} }));
app.use(express.urlencoded({ extended: false }));

// ==========================================
// Reject Mongo operators and dotted field paths before passing input to Mongoose.
const unsafe = value => value && typeof value === "object" &&
  Object.entries(value).some(([key, child]) => key.startsWith("$") || key.includes(".") || unsafe(child));
app.use((req, res, next) => {
  const handshake = /^\/(api\/)?whatsapp\/webhook\//.test(req.path) && req.method === "GET";
  if (unsafe(req.body) || (!handshake && unsafe(req.query)) || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: "Invalid request fields." });
  }
  for (const field of ["tenantId", "companyId", "_id", "__v", "createdAt", "updatedAt"]) {
    if (req.body) delete req.body[field];
  }
  next();
});

// NODEMAILER VERIFY
// ==========================================
const startupTransporter = createTransporter();
if (startupTransporter) {
  startupTransporter.verify((error) => {
    if (error) {
      console.error("❌ Nodemailer Transporter Error:", error.message);
    } else {
      console.log("✅ SMTP Mailer is ready to send emails");
    }
  });
} else {
  console.warn("⚠️ SMTP credentials missing in server environment variables (SMTP_USER / SMTP_PASS)");
}

// ==========================================
// API ROUTES
// ==========================================
// Auth
app.use("/api/files", fileRoutes);
app.use("/api/auth", authRoutes);

// Core Modules
app.use("/api/invoices", invoiceRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/masters", masterRoutes);
app.use("/masters", masterRoutes);
app.use("/api/tenant", tenantRoutes);
app.use("/tenant", tenantRoutes);

// Expenses & Procurement
app.use("/api/expenses", expenseRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/purchase-orders", purchaseOrderRoutes);

// HR, Attendance, Leaves & Payroll
app.use("/api/attendance", attendanceRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/tasks", taskRoutes);

// Notifications, Reports & AI
app.use("/api/notifications", notificationRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/audit-logs", auditLogRoutes);
app.use("/audit-logs", auditLogRoutes);
app.use("/api/telegram", telegramRoutes);
app.use("/telegram", telegramRoutes);
app.use("/api/whatsapp", whatsappRoutes);
app.use("/whatsapp", whatsappRoutes);
app.use("/api/public/booking", publicBookingRoutes);
app.use("/public/booking", publicBookingRoutes);


// ==========================================
// HEALTH CHECK & DIAGNOSTICS
// ==========================================
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Business OS Backend Server is running healthy!",
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// 404 HANDLER
// ==========================================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
  console.error("❌ Global Server Error:", err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.status === 413 ? "The upload exceeds the size limit." : "Request could not be processed.",
  });
});

// ==========================================
// START SERVER (Ensures MongoDB is connected before services boot)
// ==========================================
const startServer = async () => {
  try {
    // 1. Connect to MongoDB first
    await connectDB();

    // 2. Start HTTP Listener
    const server = app.listen(PORT, process.env.HOST || undefined, async () => {
      console.log(`🚀 Server running on http://localhost:${server.address().port}`);

      // 3. Initialize background services only after DB is live
      try {
        await initializeConnectedTelegramBots();
      } catch (err) {
        console.warn("⚠️ Failed to start Telegram bots on launch:", err.message);
      }

      startTelegramScheduler();
    });
  } catch (error) {
    console.error("❌ Fatal MongoDB connection error on launch:", error.message);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== "test") startServer();

