import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "@/layouts/DashboardLayout";
import { useAuth } from "@/context/AuthContext";

// Auth
import Login from "@/modules/auth/Login";
import Register from "@/modules/auth/Register";
import ForgotPassword from "@/modules/auth/ForgotPassword";
import ResetPassword from "@/modules/auth/ResetPassword";

// Onboarding
const Welcome = lazy(() => import("@/modules/onboarding/Welcome"));
const BusinessInfo = lazy(() => import("@/modules/onboarding/BusinessInfo"));
const IndustrySelection = lazy(() => import("@/modules/onboarding/IndustrySelection"));
const Complete = lazy(() => import("@/modules/onboarding/Complete"));

// Dashboard
const Dashboard = lazy(() => import("@/modules/dashboard/Dashboard"));

// CRM
const Customers = lazy(() => import("@/modules/crm/Customers"));
const AddCustomer = lazy(() => import("@/modules/crm/AddCustomer"));
const CustomerProfile = lazy(() => import("@/modules/crm/CustomerProfile"));
const EditCustomer = lazy(() => import("@/modules/crm/EditCustomer"));

// Appointments
const Appointments = lazy(() => import("@/modules/appointments/Appointments"));
const Booking = lazy(() => import("@/modules/appointments/Booking"));
const AppointmentDetails = lazy(() => import("@/modules/appointments/AppointmentDetails"));
const Calendar = lazy(() => import("@/modules/appointments/Calendar"));

// Billing
const Invoices = lazy(() => import("@/modules/billing/Invoices"));
const InvoiceDetails = lazy(() => import("@/modules/billing/InvoiceDetails"));
const Payments = lazy(() => import("@/modules/billing/Payments"));
const Expenses = lazy(() => import("@/modules/billing/Expenses"));
const CreateInvoice = lazy(() => import("@/modules/billing/CreateInvoice"));

// Inventory
const Inventory = lazy(() => import("@/modules/inventory/Inventory"));
const Products = lazy(() => import("@/modules/inventory/Products"));
const PurchaseOrders = lazy(() => import("@/modules/inventory/PurchaseOrders"));
const Suppliers = lazy(() => import("@/modules/inventory/Suppliers"));
const CreateProduct = lazy(() => import("@/modules/inventory/CreateProduct"));

// Employees
const Employees = lazy(() => import("@/modules/employees/Employees"));
const OwnerEmployeeProfile = lazy(() => import("@/modules/employees/EmployeeProfile"));
const Attendance = lazy(() => import("@/modules/employees/Attendance"));
const Leaves = lazy(() => import("@/modules/employees/Leaves"));
const Payroll = lazy(() => import("@/modules/employees/Payroll"));
const Tasks = lazy(() => import("@/modules/employees/Tasks"));

// Employee Portal
const EmployeeDashboard = lazy(() => import("@/modules/employee/EmployeeDashboard"));
const MySchedule = lazy(() => import("@/modules/employee/MySchedule"));
const MyAttendance = lazy(() => import("@/modules/employee/MyAttendance"));
const MyLeaves = lazy(() => import("@/modules/employee/MyLeaves"));
const MyPayslips = lazy(() => import("@/modules/employee/MyPayslips"));
const MyTasks = lazy(() => import("@/modules/employee/MyTasks"));

const EmployeeSettings = lazy(() => import("@/modules/employee/settings/EmployeeSettings"));
const EmployeeAIChat = lazy(() => import("@/modules/employee/ai/EmployeeAIChat"));
const EmployeeNotifications = lazy(() => import("@/modules/employee/components/EmployeeNotifications"));

// Reports
const Reports = lazy(() => import("@/modules/reports/Reports"));
const RevenueReport = lazy(() => import("@/modules/reports/RevenueReport"));
const SalesReport = lazy(() => import("@/modules/reports/SalesReport"));
const EmployeeReport = lazy(() => import("@/modules/reports/EmployeeReport"));
const InventoryReport = lazy(() => import("@/modules/reports/InventoryReport"));

// AI
const AIHome = lazy(() => import("@/modules/ai/AIHome"));
const AIChat = lazy(() => import("@/modules/ai/AIChat"));
const BusinessHealth = lazy(() => import("@/modules/ai/BusinessHealth"));
const Insights = lazy(() => import("@/modules/ai/Insights"));
const Predictions = lazy(() => import("@/modules/ai/Predictions"));
const Recommendations = lazy(() => import("@/modules/ai/Recommendations"));

// Settings
const General = lazy(() => import("@/modules/settings/General"));
const Business = lazy(() => import("@/modules/settings/Business"));
const Users = lazy(() => import("@/modules/settings/Users"));
const Roles = lazy(() => import("@/modules/settings/Roles"));
const Security = lazy(() => import("@/modules/settings/Security"));
const AISettings = lazy(() => import("@/modules/settings/AISettings"));
const Integrations = lazy(() => import("@/modules/settings/Integrations"));
const Subscription = lazy(() => import("@/modules/settings/Subscription"));
const Appearance = lazy(() => import("@/modules/settings/Appearance"));
const Masters = lazy(() => import("@/modules/settings/Masters"));
const ArchivedEmployees = lazy(() => import("@/modules/settings/ArchivedEmployees"));

// Notifications
const Notifications = lazy(() => import("@/modules/notifications/Notifications"));

// Files
const Files = lazy(() => import("@/modules/files/Files"));

// Public Booking Portal
const PublicBookingPage = lazy(() => import("@/modules/public/PublicBookingPage"));

import ProtectedRoute from "./ProtectedRoute";

// ==========================================
// ROOT REDIRECT
// ==========================================

function RootRedirect() {
  const { user } = useAuth();

  const normalizedRole = user?.role?.toUpperCase();

  return (
    <Navigate
      to={
        normalizedRole === "EMPLOYEE"
          ? "/employee/dashboard"
          : "/dashboard"
      }
      replace
    />
  );
}

// ==========================================
// PUBLIC ROUTE GUARD
// ==========================================

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) return null;

  if (isAuthenticated) {
    const onboardingPending =
      localStorage.getItem("business-os-onboarding") === "pending";

    if (
      onboardingPending &&
      user?.role?.toUpperCase() !== "EMPLOYEE"
    ) {
      return <Navigate to="/onboarding" replace />;
    }

    const normalizedRole = user?.role?.toUpperCase();

    return (
      <Navigate
        to={
          normalizedRole === "EMPLOYEE"
            ? "/employee/dashboard"
            : "/dashboard"
        }
        replace
      />
    );
  }

  return children;
}

// ==========================================
// ONBOARDING GUARD
// ==========================================

function OnboardingRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) return null;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role?.toUpperCase() === "EMPLOYEE") {
    return <Navigate to="/employee/dashboard" replace />;
  }

  return children;
}

// ==========================================
// APP ROUTES
// ==========================================

export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center bg-slate-950 text-slate-200" role="status">Loading workspace...</div>}>
    <Routes>

      {/* ========================================
          AUTH
      ======================================== */}

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/employee/login"
        element={<Navigate to="/login?role=employee" replace />}
      />

      <Route
        path="/login/employee"
        element={<Navigate to="/login?role=employee" replace />}
      />

      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <Register />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      {/* ========================================
          PUBLIC CLIENT BOOKING PORTAL
      ======================================== */}
      <Route
        path="/book/:tenantSlug"
        element={<PublicBookingPage />}
      />
      <Route
        path="/book"
        element={<PublicBookingPage />}
      />

      {/* ========================================
          ONBOARDING
      ======================================== */}

      <Route
        path="/onboarding"
        element={
          <OnboardingRoute>
            <Welcome />
          </OnboardingRoute>
        }
      />

      <Route
        path="/onboarding/business"
        element={
          <OnboardingRoute>
            <BusinessInfo />
          </OnboardingRoute>
        }
      />

      <Route
        path="/onboarding/industry"
        element={
          <OnboardingRoute>
            <IndustrySelection />
          </OnboardingRoute>
        }
      />

      <Route
        path="/onboarding/complete"
        element={
          <OnboardingRoute>
            <Complete />
          </OnboardingRoute>
        }
      />

      {/* ========================================
          OWNER / MANAGEMENT
      ======================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={[
              "OWNER",
              "ADMIN",
              "SUPER_ADMIN",
              "owner",
              "admin",
            ]}
          >
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<RootRedirect />} />

        <Route path="/dashboard" element={<Dashboard />} />

        {/* CRM */}
        <Route path="/crm" element={<Customers />} />
        <Route path="/customers" element={<Navigate to="/crm" replace />} />
        <Route path="/crm/add" element={<AddCustomer />} />
        <Route path="/crm/profile" element={<CustomerProfile />} />
        <Route path="/crm/edit" element={<EditCustomer />} />

        {/* Appointments */}
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/appointments/booking" element={<Booking />} />
        <Route
          path="/appointments/details"
          element={<AppointmentDetails />}
        />
        <Route
          path="/appointments/calendar"
          element={<Calendar />}
        />

        {/* Billing */}
        <Route path="/billing" element={<Navigate to="/billing/invoices" replace />} />
        <Route path="/billing/invoices" element={<Invoices />} />
        <Route path="/billing/create" element={<CreateInvoice />} />
        <Route
          path="/billing/invoice/create"
          element={<CreateInvoice />}
        />
        <Route
          path="/billing/invoice-details"
          element={<InvoiceDetails />}
        />
        <Route
          path="/billing/invoices/:id"
          element={<InvoiceDetails />}
        />
        <Route
          path="/billing/invoice-details/:id"
          element={<InvoiceDetails />}
        />
        <Route path="/billing/payments" element={<Payments />} />
        <Route path="/billing/expenses" element={<Expenses />} />

        {/* Inventory */}
        <Route path="/inventory" element={<Inventory />} />
        <Route
          path="/inventory/products"
          element={<Products />}
        />
        <Route
          path="/inventory/purchase-orders"
          element={<PurchaseOrders />}
        />
        <Route
          path="/inventory/suppliers"
          element={<Suppliers />}
        />
        <Route
          path="/inventory/create"
          element={<CreateProduct />}
        />

        {/* Employees */}
        <Route path="/employees" element={<Employees />} />
        <Route
          path="/employees/profile"
          element={<OwnerEmployeeProfile />}
        />
        <Route
          path="/employees/profile/:id"
          element={<OwnerEmployeeProfile />}
        />
        <Route
          path="/employees/:id"
          element={<OwnerEmployeeProfile />}
        />
        <Route
          path="/employees/attendance"
          element={<Attendance />}
        />
        <Route path="/employees/leaves" element={<Leaves />} />
        <Route path="/employees/payroll" element={<Payroll />} />
        <Route path="/employees/tasks" element={<Tasks />} />

        {/* Reports */}
        <Route path="/reports" element={<Reports />} />
        <Route
          path="/reports/revenue"
          element={<RevenueReport />}
        />
        <Route
          path="/reports/sales"
          element={<SalesReport />}
        />
        <Route
          path="/reports/employees"
          element={<EmployeeReport />}
        />
        <Route
          path="/reports/inventory"
          element={<InventoryReport />}
        />

        {/* AI */}
        <Route path="/ai" element={<AIHome />} />
        <Route path="/ai/chat" element={<AIChat />} />
        <Route path="/ai/health" element={<BusinessHealth />} />
        <Route path="/ai/insights" element={<Insights />} />
        <Route
          path="/ai/predictions"
          element={<Predictions />}
        />
        <Route
          path="/ai/recommendations"
          element={<Recommendations />}
        />

        {/* Settings */}
        <Route path="/settings" element={<General />} />
        <Route
          path="/settings/business"
          element={<Business />}
        />
        <Route path="/settings/users" element={<Users />} />
        <Route path="/settings/roles" element={<Roles />} />
        <Route
          path="/settings/security"
          element={<Security />}
        />
        <Route
          path="/settings/ai"
          element={<AISettings />}
        />
        <Route
          path="/settings/integrations"
          element={<Integrations />}
        />
        <Route
          path="/settings/subscription"
          element={<Subscription />}
        />
        <Route
          path="/settings/appearance"
          element={<Appearance />}
        />
        <Route
          path="/settings/masters"
          element={<Masters />}
        />
        <Route
          path="/settings/archived-employees"
          element={<ArchivedEmployees />}
        />

        {/* General */}
        <Route
          path="/notifications"
          element={<Notifications />}
        />
        <Route path="/files" element={<Files />} />
      </Route>

      {/* ========================================
          EMPLOYEE PORTAL
      ======================================== */}

      <Route
        element={
          <ProtectedRoute
            allowedRoles={["EMPLOYEE", "employee"]}
          >
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/employee/dashboard"
          element={<EmployeeDashboard />}
        />
        <Route
          path="/employee/schedule"
          element={<MySchedule />}
        />
        <Route
          path="/employee/attendance"
          element={<MyAttendance />}
        />
        <Route
          path="/employee/leaves"
          element={<MyLeaves />}
        />
        <Route
          path="/employee/payslips"
          element={<MyPayslips />}
        />
        <Route
          path="/employee/tasks"
          element={<MyTasks />}
        />
        <Route
          path="/employee/settings"
          element={<EmployeeSettings />}
        />
        <Route
          path="/employee/profile"
          element={<Navigate to="/employee/settings" replace />}
        />
        <Route
          path="/employee/ai"
          element={<EmployeeAIChat />}
        />
        <Route
          path="/employee/notifications"
          element={<EmployeeNotifications />}
        />
      </Route>

      {/* ========================================
          FALLBACK
      ======================================== */}

      <Route path="*" element={<RootRedirect />} />

    </Routes>
    </Suspense>
  );
}