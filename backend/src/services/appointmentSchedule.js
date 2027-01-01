import Appointment from "../models/appointment.model.js";
import Employee from "../models/employee.model.js";
import Leave from "../models/leave.model.js";

function minutes(time) {
  const match = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)?$/i.exec(time);
  if (!match) return NaN;
  const [, h, m, period] = match;
  if (period ? (+h < 1 || +h > 12) : +h > 23) return NaN;
  return (period ? +h % 12 + (period.toUpperCase() === "PM" ? 12 : 0) : +h) * 60 + Number(m);
}

export async function checkSchedule(tenantId, booking, excludeId) {
  const { date, time, employee, status } = booking;
  const start = minutes(time);
  const duration = Number(booking.duration ?? 30);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date || !Number.isFinite(start) ||
      !Number.isInteger(duration) || duration < 1 || start + duration > 1440) {
    return "Enter a valid date, time and duration within the same day.";
  }
  if (!employee || ["Any Available Specialist", "Unassigned"].includes(employee) || status === "CANCELLED") return;
  const staff = await Employee.find({tenantId, name: employee, status: "ACTIVE"}).limit(2).lean();
  if (staff.length !== 1) return "Choose a uniquely named active employee or leave the booking unassigned.";
  if (await Leave.exists({tenantId, employeeId: staff[0].employeeId, status: "Approved", from: {$lte:date}, to: {$gte:date}})) {
    return "This employee has approved leave on that date.";
  }
  const bookings = await Appointment.find({tenantId, employee, date, status: {$ne:"CANCELLED"},
    ...(excludeId ? {_id: {$ne: excludeId}} : {})}).select("time duration").lean();
  if (bookings.some(row => minutes(row.time) < start + duration && start < minutes(row.time) + Number(row.duration || 30))) {
    return "This employee has another appointment during that time.";
  }
}
