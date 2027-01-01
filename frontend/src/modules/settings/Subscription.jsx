import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { CreditCard, Check, Zap, Users, Briefcase, Activity } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchCustomers } from "@/api/customer.api";
import { fetchEmployees } from "@/api/employees.api";

const plans = [
  {
    name: "Starter",
    price: "₹999/month",
    features: ["Customer CRM", "Appointments", "Basic Reports", "Single Branch"],
  },
  {
    name: "Professional",
    price: "₹2499/month",
    features: [
      "Everything in Starter",
      "AI Business Analyst",
      "Employee & Attendance OS",
      "Payroll & Direct Payslips",
      "Advanced Reports",
    ],
  },
  {
    name: "Enterprise",
    price: "₹4999/month",
    features: [
      "Everything in Professional",
      "Multi-Tenant Branches",
      "Custom Webhooks & Integrations",
      "Unlimited Staff & Clients",
      "Priority SLA Support",
    ],
  },
];

export default function Subscription() {
  const { token } = useAuth();
  const [plan, setPlan] = useState("");
  const [message, setMessage] = useState("");
  const [counts, setCounts] = useState({
    customers: 0,
    employees: 0,
    loading: true,
  });

  useEffect(() => {
    async function loadUsage() {
      if (!token) return;
      try {
        const [cRes, eRes] = await Promise.all([
          fetchCustomers(token).catch(() => ({ customers: [] })),
          fetchEmployees(token).catch(() => ({ employees: [] })),
        ]);
        const custCount = cRes.customers?.length ?? cRes.data?.length ?? 0;
        const empCount = eRes.employees?.length ?? eRes.data?.length ?? 0;
        setCounts({
          customers: custCount,
          employees: empCount,
          loading: false,
        });
      } catch {
        setCounts((prev) => ({ ...prev, loading: false }));
      }
    }
    loadUsage();
  }, [token]);

  const upgrade = (selected) => {
    setPlan(selected);
    setMessage(`${selected} selected for comparison. No charges were made.`);
    setTimeout(() => {
      setMessage("");
    }, 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link to="/settings" className="mb-3 block text-sm text-slate-400 hover:text-white">
          ← Back to Settings
        </Link>
        <h1 className="text-3xl font-bold text-white">Subscription & Plan</h1>
        <p className="mt-1 text-slate-400">
          View your workspace usage and compare plans. Online upgrades are unavailable.
        </p>
      </div>

      {/* Selected */}
      <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-600 p-3 text-white">
            <Zap size={22} />
          </div>
          <div>
            <p className="text-sm text-slate-300">Plan comparison</p>
            <h2 className="text-2xl font-bold text-white">{plan || "Select a plan to compare"}</h2>
          </div>
        </div>
      </div>

      {/* Available Plans */}
      <div>
        <h2 className="mb-5 text-xl font-semibold text-white">Available Plans</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((item) => (
            <div
              key={item.name}
              className={`rounded-2xl border p-6 ${
                plan === item.name ? "border-indigo-500 bg-indigo-500/10" : "border-slate-800 bg-slate-900"
              }`}
            >
              <h3 className="text-xl font-semibold text-white">{item.name}</h3>
              <p className="mt-2 text-2xl font-bold text-white">{item.price}</p>
              <div className="mt-5 space-y-3">
                {item.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2 text-sm text-slate-300">
                    <Check size={16} className="text-emerald-400" />
                    {feature}
                  </div>
                ))}
              </div>
              <button
                onClick={() => upgrade(item.name)}
                className="mt-6 w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 cursor-pointer"
              >
                {plan === item.name ? "Current Plan" : "Compare plan"}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Real-time Dynamic Resource Usage */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="mb-5 text-xl font-semibold text-white">Live Workspace Usage</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-slate-800/80 p-5 border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Registered Customers</span>
              <Users size={16} className="text-indigo-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-white">
              {counts.loading ? "..." : counts.customers} 
            </p>
          </div>

          <div className="rounded-xl bg-slate-800/80 p-5 border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Active Workforce</span>
              <Briefcase size={16} className="text-emerald-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-white">
              {counts.loading ? "..." : counts.employees} 
            </p>
          </div>

          <div className="rounded-xl bg-slate-800/80 p-5 border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Payment provider</span>
              <Activity size={16} className="text-teal-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-emerald-400">
              Not connected
            </p>
          </div>
        </div>
      </div>

      {/* Billing History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center gap-3 mb-5">
          <CreditCard className="text-indigo-400" />
          <h2 className="text-xl font-semibold text-white">Billing History</h2>
        </div>
        <div className="space-y-3">
          <p className="text-slate-400">No billing provider is connected. Subscription payments are unavailable.</p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-400">
          {message}
        </div>
      )}
    </div>
  );
}