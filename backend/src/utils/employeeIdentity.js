import Employee from "../models/employee.model.js";

export const isEmployeeUser = (req) =>
  req.user?.role?.toUpperCase() === "EMPLOYEE";

export const getEmployeeIdentity = async (req) => {
  if (!isEmployeeUser(req)) return null;

  const employee = req.employee;
  if (!employee) throw new Error("Missing authenticated employee record.");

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
  return { $or: [
    {assignedEmployeeId: identity.employeeId},
    {assignedEmployeeId: {$in:["",null]}, $or:orList},
  ] };
};

