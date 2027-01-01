import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Outlet } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import API from "@/api/axios";

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const escape = event => { if (event.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const [business, setBusiness] = useState(null);

  useEffect(() => {
    let mounted = true;

    const loadBusiness = async () => {
      try {
        const response = await API.get("/tenant/me");

        if (mounted && response.data?.success) {
          setBusiness(response.data.data);
        }
      } catch (error) {
        console.error("Failed to load business profile:", error);
      }
    };

    loadBusiness();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="flex h-dvh bg-slate-950 text-white">
      {/* Sidebar */}
      {mobileOpen && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <div id="workspace-navigation" className={`fixed left-0 top-0 z-50 h-dvh w-64 ${mobileOpen ? "block" : "hidden"} ${collapsed ? "lg:hidden" : "lg:block"}`}>
        <Sidebar business={business} onNavigate={() => setMobileOpen(false)} onClose={() => {
          setMobileOpen(false);
          if (window.matchMedia("(min-width: 1024px)").matches) setCollapsed(true);
        }} />
      </div>

      {/* Main */}
      <div className={`flex min-w-0 flex-1 flex-col ${collapsed ? "" : "lg:ml-64"}`}>
        <Topbar business={business} menu={
          <button aria-controls="workspace-navigation" aria-label="Open navigation" aria-expanded={mobileOpen}
            className={`mr-2 rounded-xl border border-slate-700 p-2 ${collapsed ? "" : "lg:hidden"}`}
            onClick={() => window.matchMedia("(min-width: 1024px)").matches ? setCollapsed(false) : setMobileOpen(true)}>
            <Menu size={20} />
          </button>
        } />

        <main className="min-w-0 flex-1 overflow-auto p-3 sm:p-5 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}