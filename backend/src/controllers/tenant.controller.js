import { mail } from "../services/mail.js";
import Tenant from "../models/Tenant.js";

function profile(tenant) {
  const data = tenant.toObject();
  delete data.telegramConfig;
  delete data.whatsappConfig;
  if (data.aiConfig) {
    data.aiConfig.hasApiKey = Boolean(data.aiConfig.apiKey);
    delete data.aiConfig.apiKey;
  }
  return data;
}

const resolveTenant = req => Tenant.findById(req.tenantId);

// ==========================================
// GET MY BUSINESS
// GET /api/tenant/me
// ==========================================

export const getMyTenant = async (req, res) => {
  try {
    const tenant = await resolveTenant(req);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found.",
      });
    }

    return res.status(200).json({
      success: true,
      smtpStatus: req.user.role === "EMPLOYEE" ? undefined : mail.status(),
      smtpConfigured: req.user.role === "EMPLOYEE" ? undefined : mail.configured(),
      data: req.user.role === "EMPLOYEE" ? { companyName: tenant.companyName, businessType: tenant.businessType, disabled: req.disabled } : profile(tenant),
    });
  } catch (error) {
    console.error("Get Tenant Error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Failed to load business profile.",
    });
  }
};

// ==========================================
// UPDATE MY BUSINESS
// PUT /api/tenant/me
// ==========================================

export const updateMyTenant = async (req, res) => {
  try {
    const tenant = await resolveTenant(req);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Unable to create business workspace.",
      });
    }

    const {
      companyName,
      businessType,
      description,
      businessEmail,
      businessPhone,
      address,
      city,
      state,
      country,
      postalCode,
      website,
      logo,
      theme,
      brandColor,
      compactLayout,
      showAnimations,
      openTime,
      closeTime,
      onboardingCompleted,
    } = req.body;

    if (companyName !== undefined && !companyName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Business name cannot be empty.",
      });
    }

    if (companyName?.trim()) tenant.companyName = companyName.trim();
    if (businessType !== undefined) tenant.businessType = businessType?.trim() || "Other";
    if (description !== undefined) tenant.description = description?.trim() || "";
    if (businessEmail !== undefined) tenant.businessEmail = businessEmail?.trim().toLowerCase() || "";
    if (businessPhone !== undefined) tenant.businessPhone = businessPhone?.trim() || "";
    if (address !== undefined) tenant.address = address?.trim() || "";
    if (city !== undefined) tenant.city = city?.trim() || "";
    if (state !== undefined) tenant.state = state?.trim() || "";
    if (country !== undefined) tenant.country = country?.trim() || "India";
    if (postalCode !== undefined) tenant.postalCode = postalCode?.trim() || "";
    if (website !== undefined) tenant.website = website?.trim() || "";
    if (logo !== undefined) tenant.logo = logo || "";

    if (theme !== undefined) tenant.theme = theme;
    if (brandColor !== undefined) tenant.brandColor = brandColor;
    if (compactLayout !== undefined) tenant.compactLayout = Boolean(compactLayout);
    if (showAnimations !== undefined) tenant.showAnimations = Boolean(showAnimations);

    if (req.body.aiConfig !== undefined) {
      tenant.aiConfig = {
        ...tenant.toObject().aiConfig,
        ...req.body.aiConfig,
        apiKey: req.body.aiConfig.apiKey?.trim() || tenant.aiConfig?.apiKey || "",
      };
    }

    if (openTime !== undefined) tenant.openTime = openTime?.trim() || "";
    if (closeTime !== undefined) tenant.closeTime = closeTime?.trim() || "";

    if (onboardingCompleted === true) {
      tenant.onboardingCompleted = true;
      tenant.onboardingCompletedAt =
        tenant.onboardingCompletedAt || new Date();
    }

    await tenant.save();

    return res.status(200).json({
      success: true,
      message:
        onboardingCompleted === true
          ? "Business setup completed successfully."
          : "Business profile updated successfully.",
      data: profile(tenant),
    });
  } catch (error) {
    console.error("Update Tenant Error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Failed to update business profile.",
    });
  }
};