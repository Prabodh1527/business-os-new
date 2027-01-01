import { API_BASE } from "@/config/apiBase";
import { AuthContext } from "./AuthContext";
import { useEffect, useState, useCallback } from "react";
import {
  clearAuthStorage,
  completeOnboardingForUser,
  getStoredUser,
} from "@/services/authService";



export function AuthProvider({ children }) {
  // Helper to parse JWT and verify expiration
  const isTokenExpired = useCallback((jwtToken) => {
    if (!jwtToken || typeof jwtToken !== "string") return true;
    try {
      const parts = jwtToken.split(".");
      if (parts.length !== 3) return true;

      // Safe base64url decoding
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );

      const payload = JSON.parse(jsonPayload);
      if (!payload.exp) return true;

      // 5-second buffer to prevent edge-case timing errors
      return Date.now() >= payload.exp * 1000 - 5000;
    } catch {
      return true; // Treat malformed tokens as expired
    }
  }, []);

  const [user, setUser] = useState(() => {
    const stored = getStoredUser();
    const token = localStorage.getItem("token");
    return stored && stored.token === token && !isTokenExpired(token) ? stored : null;
  });
  const [token, setToken] = useState(user?.token || null);
  const loading = false;

  const persistAuth = useCallback((userData, rawToken) => {
    if (userData && rawToken) {
      setUser(userData);
      setToken(rawToken);

      localStorage.setItem("token", rawToken);

      const fullAuthPayload = {
        ...(typeof userData === "object" ? userData : {}),
        token: rawToken,
      };
      localStorage.setItem("business-os-auth", JSON.stringify(fullAuthPayload));
      localStorage.setItem("user", JSON.stringify(userData));
    } else {
      setUser(null);
      setToken(null);
      clearAuthStorage();
      localStorage.removeItem("business-os-auth");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const timer = setTimeout(() => persistAuth(null, null), Math.max(0, payload.exp * 1000 - Date.now()));
    return () => clearTimeout(timer);
  }, [token, persistAuth]);

  useEffect(() => {
    if (user?.role !== "EMPLOYEE" || !token) return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const response = await fetch(`${API_BASE}/api/tenant/me`, {
          headers: { Authorization: "Bearer " + token }, signal: controller.signal, cache: "no-store",
        });
        if (controller.signal.aborted || token !== localStorage.getItem("token")) return;
        if (response.status === 401) return persistAuth(null, null);
        if (!response.ok) return;
        const { disabled } = (await response.json()).data;
        if (!controller.signal.aborted && Array.isArray(disabled) &&
            JSON.stringify(disabled) !== JSON.stringify(user.disabled || [])) {
          persistAuth({ ...user, disabled }, token);
        }
      } catch {
        // Keep the current view during a network outage. The API checks every request.
      } finally {
        busy = false;
      }
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user, token, persistAuth]);

  // Sync session state across multiple tabs or external clear calls
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "business-os-auth" && e.newValue) {
        window.location.reload();
      } else if (e.key === "token" || e.key === "business-os-auth") {
        if (!e.newValue) {
          setUser(null);
          setToken(null);
        } else if (e.key === "token" && e.newValue !== token) {
          if (!isTokenExpired(e.newValue)) {
            setToken(e.newValue);
          } else {
            persistAuth(null, null);
          }
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [token, isTokenExpired, persistAuth]);

  const signIn = async ({ email, password, role = "OWNER" }) => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          message: data.message || "Invalid credentials",
        };
      }

      const jwtToken = data.token || data.user?.token;
      const userObj = data.user || data;

      if (!jwtToken) {
        return {
          success: false,
          message: "No token returned from backend login response",
        };
      }

      localStorage.setItem("business-os-onboarding", userObj.role === "EMPLOYEE" || userObj.onboardingCompleted ? "completed" : "pending");
      persistAuth(userObj, jwtToken);

      return {
        success: true,
        user: userObj,
        token: jwtToken,
        message: data.message,
      };
    } catch (error) {
      console.error("SignIn server connection error:", error);
      return {
        success: false,
        message: "Server connection failed. Please ensure your backend is running.",
      };
    }
  };

  const signUp = async ({ name, email, password, role = "OWNER" }) => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          message: data.message || "Registration failed",
        };
      }

      const jwtToken = data.token || data.user?.token;
      const userObj = data.user || data;

      if (!jwtToken) {
        return {
          success: false,
          message: "No token returned from backend registration response",
        };
      }

      persistAuth(userObj, jwtToken);

      return {
        success: true,
        user: userObj,
        token: jwtToken,
        message: data.message,
      };
    } catch (error) {
      console.error("SignUp server connection error:", error);
      return {
        success: false,
        message: "Server connection failed. Please ensure your backend is running.",
      };
    }
  };

  const signOut = useCallback(() => {
    persistAuth(null, null);
  }, [persistAuth]);

  const completeOnboarding = () => {
    if (!user) return;
    const nextUser = completeOnboardingForUser(user);
    if (nextUser) {
      persistAuth(nextUser, token);
    }
  };

  const getAuthHeaders = useCallback(() => {
    return {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    };
  }, [token]);

  const value = {
      user,
      token,
      loading,
      signIn,
      signUp,
      signOut,
      logout: signOut,
      completeOnboarding,
      getAuthHeaders,
      isAuthenticated: Boolean(token && !isTokenExpired(token)),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

