import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { pathname } = useLocation();
  const { user, loading, isAuthenticated } = useAuth();

  // 2. Show loading state while checking session
  if (loading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300 font-medium">
        Loading your workspace…
      </div>
    );
  }

  // 3. Redirect unauthenticated users back to login
  if (!user || !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // 4. Prevent unauthorized roles from entering restricted routes (case-insensitive check)
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = (user.role || "").toUpperCase();
    const normalizedAllowedRoles = allowedRoles.map((role) => role.toUpperCase());

    if (!normalizedAllowedRoles.includes(userRole)) {
      const defaultRolePath = userRole === "EMPLOYEE" ? "/employee/dashboard" : "/dashboard";
      return <Navigate to={defaultRolePath} replace />;
    }
  }

  if (user.role === "EMPLOYEE" && user.disabled?.includes(pathname.split("/").filter(Boolean).at(-1))) {
    return <Navigate to="/employee/dashboard" replace />;
  }
  // 5. Render children or nested router <Outlet /> wrapper
  return children ? children : <Outlet />;
}