import Employee from "../models/employee.model.js";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Tenant from "../models/Tenant.js";

export const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET?.trim()) throw new Error("Set JWT_SECRET before starting Business OS.");

const employeeRoutes = {
  employees: /^(GET|PATCH) \/me$/,
  appointments: /^(GET \/|(?:PATCH|PUT) \/[a-f0-9]{24})$/i,
  attendance: /^(GET \/(summary|corrections)?|POST \/(clock-in|clock-out|corrections))$/,
  leaves: /^(GET \/(policy|balance\/[^/]+)?|POST \/|DELETE \/[a-f0-9]{24})$/i,
  payroll: /^GET \/([a-f0-9]{24}\/payslip)?$/i,
  tasks: /^(GET|POST) \/$|^(PATCH|PUT|DELETE) \/[a-f0-9]{24}$/i,
  notifications: /^GET \/$|^PATCH \/(read-all|[a-f0-9]{24}\/read)$/i,
  tenant: /^GET \/me$/,
  masters: /^GET \/$/,
  telegram: /^(GET \/(account|status)|POST \/(link-token|unlink))$/,
  auth: /^PUT \/update-password$/,
  ai: /^POST \/chat$/,
};

export const protect = async (req, res, next) => {
  const reject = () => res.status(401).json({ success: false, message: "Please sign in again." });
  let claims;
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    claims = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return reject();
  }
  try {
    const user = await User.findById(claims.userId).select("-resetOtp -resetOtpExpire -telegramLinkToken").lean();
    if (!user?.tenantId || !claims.exp || claims.tenantId !== String(user.tenantId) ||
        claims.role !== user.role || (claims.version ?? 0) !== (user.sessionVersion ?? 0) ||
        !["ACTIVE", "ON_LEAVE"].includes(user.status?.toUpperCase() || "ACTIVE")) return reject();

    const workspace = { _id: user.tenantId, status: "ACTIVE" };
    if (user.role === "OWNER") workspace.ownerId = user._id;
    const tenant = await Tenant.findOne(workspace).select("staffAccess").lean();
    if (!tenant) return reject();

    req.user = user;
    req.companyId = req.tenantId = String(user.tenantId);
    if (user.role === "EMPLOYEE") {
      req.employee = await Employee.findOne({
        tenantId: req.tenantId, email: user.email, status: { $in: ["ACTIVE", "ON_LEAVE"] },
        ...(user.employeeId ? { employeeId: user.employeeId } : {}),
      }).lean();
      if (!req.employee) return reject();
      const module = req.baseUrl.split("/").pop().toLowerCase();
      req.disabled = tenant.staffAccess?.find(row => row.title === user.jobTitle)?.disabled || [];
      const permission = { appointments: "schedule", payroll: "payslips", masters: req.query.type === "Task Priority" ? "tasks" : "leaves" }[module] || module;
      if (req.disabled.includes(permission) || !employeeRoutes[module]?.test(req.method + " " + req.path) ||
          (module === "masters" && !["Leave Type","Task Priority"].includes(req.query.type))) {
        return res.status(403).json({ success: false, message: "This action requires owner access." });
      }
    } else if (!["OWNER", "ADMIN"].includes(user.role)) {
      return res.status(403).json({ success: false, message: "Portal access denied." });
    }
    next();
  } catch (error) {
    next(error);
  }
};
