import { randomUUID } from "node:crypto";
import { bookingServices } from "../services/bookingServices.js";
import express from "express";
import Tenant from "../models/Tenant.js";
import Appointment from "../models/appointment.model.js";
import Customer from "../models/customer.model.js";
import Employee from "../models/employee.model.js";
import Notification from "../models/notification.model.js";
import { sendAppointmentEmail } from "../utils/email.js";
import { notifyAppointmentEvent } from "../services/telegramNotifier.service.js";

const router = express.Router();
const timeSlots = [
  "09:30 AM",
  "10:30 AM",
  "11:30 AM",
  "12:30 PM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
  "05:00 PM",
  "06:00 PM",
];

function minutes(value) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(value);
  if (!match) return NaN;
  const [, hour, minute, period] = match;
  const h = period ? Number(hour) % 12 + (period.toUpperCase() === "PM" ? 12 : 0) : Number(hour);
  return h * 60 + Number(minute);
}


// Helper to find tenant by ID or name slug
async function findTenantBySlugOrId(identifier) {
  if (!identifier) return null;
  // If valid MongoDB ObjectId
  if (/^[0-9a-fA-F]{24}$/.test(identifier)) {
    const t = await Tenant.findById(identifier);
    return t?.status === "ACTIVE" ? t : null;
  }

  // Try matching companyName case-insensitively with dashes replaced by spaces
  const nameQuery = identifier.replace(/-/g, " ");
  const matches = await Tenant.find({ companyName: nameQuery, status: "ACTIVE" })
    .collation({ locale: "en", strength: 2 }).limit(2);
  return matches.length === 1 ? matches[0] : null;
}

/**
 * GET /api/public/booking/:slug
 * Fetch public booking info for a business
 */
router.get("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const tenant = await findTenantBySlugOrId(slug);



    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Business profile not found. Please check your booking link.",
      });
    }

    // Fetch active team members
    const employees = await Employee.find({
      tenantId: tenant._id.toString(),
      status: "ACTIVE",
    }).select("name role");

    const services = await bookingServices(tenant);



    return res.status(200).json({
      success: true,
      data: {
        tenantId: tenant._id.toString(),
        companyName: tenant.companyName || "Business OS Portal",
        businessType: tenant.businessType || "Professional Services",
        description: tenant.description || "Schedule your appointment online instantly with our team.",
        businessEmail: tenant.businessEmail || "",
        businessPhone: tenant.businessPhone || "",
        address: [tenant.address, tenant.city, tenant.state].filter(Boolean).join(", "),
        services,
        specialists: employees.map((e) => ({ name: e.name, position: e.role || "Specialist" })),
        timeSlots,
      },
    });
  } catch (error) {
    console.error("Public booking fetch error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/public/booking/:slug
 * Create an appointment from the public booking portal
 */
router.post("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const tenant = await findTenantBySlugOrId(slug);



    if (!tenant) {
      return res.status(404).json({ success: false, message: "Business not found." });
    }

    const tenantId = tenant._id.toString();
    const {
      customerName,
      customerPhone,
      customerEmail = "",
      service,
      employee = "Unassigned",
      date,
      time,
      notes = "",

    } = req.body;

    if (!customerName || !customerPhone || !service || !date || !time) {
      return res.status(400).json({
        success: false,
        message: "Customer name, phone number, service, date, and time are required.",
      });
    }

    const selected = (await bookingServices(tenant)).find(item => item.name === service);
    if (!selected || !timeSlots.includes(time) || typeof notes !== "string" || ![customerName, customerPhone, customerEmail, employee, date, time].every(v => typeof v === "string") ||
        !customerName.trim() || !customerPhone.trim() || (customerEmail && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(customerEmail)) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || date < new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ success: false, message: "Check your contact details, service and appointment date." });
    }
    if (!["Unassigned", "Any Available Specialist"].includes(employee)) {
      if (await Employee.countDocuments({ tenantId, name: employee, status: "ACTIVE" }) !== 1) {
        return res.status(400).json({ success: false, message: "Please choose an available specialist." });
      }
      const booked = await Appointment.find({ tenantId, employee, date, status: { $ne: "CANCELLED" } })
        .select("time duration").lean();
      const start = minutes(time);
      if (booked.some(slot => minutes(slot.time) < start + Number(selected.duration || 30) &&
          start < minutes(slot.time) + Number(slot.duration || 30))) {
        return res.status(409).json({ success: false, message: "That time has been booked. Please choose another slot." });
      }
    }

    // 1. Create or upsert customer in CRM
    let customer = await Customer.findOne({
      tenantId,
      $or: [{ phone: customerPhone }, ...(customerEmail ? [{ email: customerEmail.toLowerCase() }] : [])],
    });

    if (!customer) {
      customer = await Customer.create({
        tenantId,
        name: customerName,
        phone: customerPhone,
        email: customerEmail ? customerEmail.toLowerCase() : "",
        notes: `Created via Public Booking Portal for ${service}`,
      });
    }

    // 2. Generate Reference ID
    const randomSuffix = randomUUID().slice(0, 12).toUpperCase();
    const appointmentId = `APT-PUB-${randomSuffix}`;

    // 3. Create Appointment
    const appointment = await Appointment.create({
      tenantId,
      appointmentId,
      customer: {
        name: customerName,
        phone: customerPhone,
        email: customerEmail,
      },
      service,
      employee: employee || "Assigned Team Specialist",
      date,
      time,
      duration: selected.duration,
      amount: selected.price,
      paymentStatus: "PENDING",
      status: "CONFIRMED",
      notes: notes ? `Public Booking: ${notes}` : "Booked via Public Web Portal",
    });

    // 4. In-App Notification for Business Staff
    Notification.create({
      tenantId,
      title: "New Online Client Booking",
      message: `${customerName} booked ${service} on ${date} at ${time}.`,
      type: "Appointment",
      link: "/appointments",
    }).catch(() => {});

    // 5. Send Email to Customer
    if (customerEmail) {
      sendAppointmentEmail(appointment, "CONFIRMED").catch(() => {});
    }

    // 6. Send Telegram & WhatsApp Notifications Automatically
    notifyAppointmentEvent({
      tenantId,
      appointment,
      eventType: "CONFIRMED",
    }).catch((err) => console.warn("Telegram/WhatsApp dispatch warning:", err.message));

    return res.status(201).json({
      success: true,
      message: "Appointment confirmed successfully!",
      data: {
        appointmentId: appointment.appointmentId,
        service: appointment.service,
        date: appointment.date,
        time: appointment.time,
        specialist: appointment.employee,
        companyName: tenant.companyName,
      },
    });
  } catch (error) {
    console.error("Public booking submit error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
