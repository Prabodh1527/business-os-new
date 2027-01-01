import Employee from "../models/employee.model.js";

export const isEmployeeUser = (req) =>
  req.user?.role?.toUpperCase() === "EMPLOYEE";

export const getEmployeeIdentity = async (req) => {
  if (!isEmployeeUser(req)) return null;

  let employee = await Employee.findOne({
    tenantId: req.tenantId,
    email: req.user.email,
    ...(req.user.employeeId ? { employeeId: req.user.employeeId } : {}),
  }).lean();

  // If user has EMPLOYEE role but no standalone Employee record was found, provide synthesized fallback
  if (!employee && req.user) {
    employee = {
      _id: req.user._id,
      employeeId: req.user.employeeId || `EMP-${req.user._id.toString().slice(-4).toUpperCase()}`,
      name: req.user.name || "Employee",
      email: req.user.email || "",
      role: req.user.jobTitle || "Staff",
      department: req.user.department || "Operations",
      phone: req.user.phone || "",
      joinDate: new Date().toISOString().slice(0, 10),
      salary: Number(req.user.salary || 0),
      status: "ACTIVE",
    };
  }

  const uniqueName = employee.name && await Employee.countDocuments({
    tenantId: req.tenantId, name: employee.name,
  }) === 1;
  return {
    assignmentName: uniqueName ? employee.name : null,
    employeeId: employee?.employeeId || req.user?.employeeId || "",
    name: employee?.name || req.user?.name || "",
    email: employee?.email || req.user?.email || "",
    role: employee?.role || req.user?.jobTitle || "Staff",
    department: employee?.department || req.user?.department || "",
    phone: employee?.phone || req.user?.phone || "",
    joinDate: employee?.joinDate || req.user?.joinDate || "",
    salary: Number(employee?.salary ?? req.user?.salary ?? 0),
    employee,
  };
};


export const employeeAssignmentFilter = (identity) => {
  if (!identity) return {};
  const orList = [
    ...(identity.employeeId ? [{ assignedTo: identity.employeeId }] : []),
    ...(identity.assignmentName ? [{ assignedTo: identity.assignmentName, assignedToEmail: { $in: ["", null] } }] : []),
    ...(identity.email ? [{ assignedToEmail: identity.email }] : []),
  ];
  return orList.length > 0 ? { $or: orList } : {};
};

