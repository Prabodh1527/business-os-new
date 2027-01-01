import {
  Bell, Wallet, ShoppingCart, Truck, SlidersHorizontal, Tags, HandCoins,
  LayoutDashboard,
  Users,
  CalendarDays,
  Receipt,
  Package,
  UserCog,
  BarChart3,
  Bot,
  Settings,
  Clock3,
  BadgeCheck,
  FileText,
  CalendarRange,
  ListTodo,
} from "lucide-react";

const ownerNavigation = [
  { label:"Calendar", path:"/appointments/calendar", icon:CalendarRange },
  { label:"Payments", path:"/billing/payments", icon:Wallet },
  { label:"Expenses", path:"/billing/expenses", icon:HandCoins },
  { label:"Products", path:"/inventory/products", icon:Tags },
  { label:"Suppliers", path:"/inventory/suppliers", icon:Truck },
  { label:"Purchase orders", path:"/inventory/purchase-orders", icon:ShoppingCart },
  { label:"Masters", path:"/settings/masters", icon:SlidersHorizontal },
  { label:"Notifications", path:"/notifications", icon:Bell },
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Customers",
    path: "/crm",
    icon: Users,
  },
  {
    label: "Appointments",
    path: "/appointments",
    icon: CalendarDays,
  },
  {
    label: "Invoices",
    path: "/billing/invoices",
    icon: Receipt,
  },
  {
    label: "Stock levels",
    path: "/inventory",
    icon: Package,
  },
  {
    label: "Employees",
    path: "/employees",
    icon: UserCog,
  },
  {
    label: "Attendance",
    path: "/employees/attendance",
    icon: Clock3,
  },
  {
    label: "Leave Approvals",
    path: "/employees/leaves",
    icon: FileText,
  },
  {
    label: "Payroll",
    path: "/employees/payroll",
    icon: BadgeCheck,
  },
  {
    label: "Tasks",
    path: "/employees/tasks",
    icon: ListTodo,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: BarChart3,
  },
  {
    label: "AI Analyst",
    path: "/ai",
    icon: Bot,
  },
  {
    label: "Files", path: "/files", icon: FileText,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
  },
];

const employeeNavigation = [
  {
    label: "Dashboard",
    path: "/employee/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "My Schedule",
    path: "/employee/schedule",
    icon: CalendarRange,
  },
  {
    label: "My Tasks",
    path: "/employee/tasks",
    icon: ListTodo,
  },
  {
    label: "My Attendance",
    path: "/employee/attendance",
    icon: Clock3,
  },
  {
    label: "My Leaves",
    path: "/employee/leaves",
    icon: FileText,
  },
  {
    label: "My Payslips",
    path: "/employee/payslips",
    icon: BadgeCheck,
  },
  {
    label: "AI Copilot",
    path: "/employee/ai",
    icon: Bot,
  },
  { label:"Notifications", path:"/employee/notifications", icon:Bell },
  {
    label: "Settings",
    path: "/employee/settings",
    icon: Settings,
  },
];

export function getNavigationForRole(role) {
  const norm = String(role || "").toUpperCase();
  if (norm === "EMPLOYEE") return employeeNavigation;
  if (norm === "MANAGER") return ownerNavigation.filter((item) => ["/dashboard", "/appointments", "/inventory", "/employees", "/employees/attendance", "/reports"].includes(item.path));
  if (norm === "RECEPTIONIST") return ownerNavigation.filter((item) => ["/dashboard", "/crm", "/appointments", "/billing/invoices"].includes(item.path));
  return ownerNavigation;
}

export default ownerNavigation;
