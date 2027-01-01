import { useState, useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { getNavigationForRole } from "@/constants/navigation";
import { useAuth } from "@/context/AuthContext";
import { ChevronLeft, ChevronDown } from "lucide-react";

export default function Sidebar({ business, onClose, onNavigate }) {
  const { user } = useAuth();
  const navigation = getNavigationForRole(user?.role).filter(item => user?.role !== "EMPLOYEE" || !user.disabled?.includes(item.path.split("/").pop()));

  const { pathname } = useLocation();
  const menu = useRef(null);
  useEffect(()=>{
    menu.current?.querySelector('a[aria-current="page"]')?.scrollIntoView({block:"nearest"});
  },[pathname]);
  const groups = user?.role === "EMPLOYEE" ? [["My workspace", navigation]] : Object.entries({
    Overview:["Dashboard","Notifications"],
    "Customers & bookings":["Customers","Appointments","Calendar"],
    Finance:["Invoices","Payments","Expenses"],
    Inventory:["Stock levels","Products","Suppliers","Purchase orders"],
    Team:["Employees","Tasks","Attendance","Leave Approvals","Payroll"],
    Workspace:["Reports","AI Analyst","Files","Masters","Settings"],
  }).map(([title,names])=>[title,names.map(name=>navigation.find(item=>item.label===name)).filter(Boolean)]);
  const key = "business-os-nav-" + (user?._id || user?.email || user?.role);
  const [collapsed,setCollapsed] = useState(()=>{
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  });
  function toggle(title) {
    const next = {...collapsed,[title]:!collapsed[title]};
    setCollapsed(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch { /* Session only */ }
  }

  const businessName =
    business?.companyName || "Business OS";

  return (
    <aside className="flex h-dvh w-64 flex-col border-r border-slate-800 bg-slate-900/95 backdrop-blur-xl">
      {/* Logo */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-md shadow-indigo-600/30 font-extrabold text-sm tracking-wider shrink-0">
            B
          </div>
          <div className="min-w-0">
            <h1 className="font-sans text-base font-extrabold tracking-tight text-white leading-tight">
              Business OS
            </h1>
            <p className="text-[10px] font-medium text-slate-400">
              Workspace
            </p>
          </div>
        </div>

        <button aria-label="Collapse navigation" onClick={onClose} className="rounded-xl border border-slate-800 p-1.5 text-slate-400 transition hover:border-indigo-500 hover:bg-slate-800 hover:text-white">
          <ChevronLeft size={14} />
        </button>
      </div>

      {/* Navigation */}
      <nav ref={menu} aria-label="Workspace" className="flex-1 space-y-1 px-4 py-4 overflow-y-auto custom-scrollbar">
        {groups.map(([title,items])=>items.length>0 && <section key={title} className="mb-3">
          <button onClick={()=>toggle(title)} aria-expanded={!collapsed[title]}
            className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white">
            {title}
            <ChevronDown size={15} className={collapsed[title] ? "-rotate-90" : ""}/>
          </button>
          {!collapsed[title] && items.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.label}
              end={navigation.some(other=>other.path!==item.path && other.path===pathname && pathname.startsWith(item.path+"/"))} to={item.path} onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2 transition-all duration-200 ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-900/20"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`
              }
            >
              <Icon
                size={18}
                className="transition-transform duration-200 group-hover:translate-x-0.5 shrink-0"
              />

              <span className="text-[14px] font-medium truncate">
                {item.label}
              </span>
            </NavLink>
          );
        })}
        </section>)}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-800 p-4 shrink-0">
        <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-3">
          <p className="truncate text-sm font-medium text-white">
            {businessName}
          </p>

          <p className="text-[11px] text-slate-500">
            {user?.role === "EMPLOYEE" ? "Employee portal" : "Business workspace"}
          </p>
        </div>
      </div>
    </aside>
  );
}
