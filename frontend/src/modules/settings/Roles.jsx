import API from "@/api/axios";
import { useState, useEffect } from "react";
import { ShieldCheck, Save, Check } from "lucide-react";

const modules = ["schedule", "tasks", "attendance", "leaves", "payslips", "ai"];

export default function Roles() {
  const [roles, setRoles] = useState([]);
  const [savedMessage, setSavedMessage] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    Promise.all([API.get("/tenant/me"), API.get("/masters?type=Employee Role"), API.get("/employees")])
      .then(([tenant, masters, employees]) => {
        const saved = tenant.data.data.staffAccess || [];
        const titles = new Set([...masters.data.data.map(row => row.name),
          ...employees.data.data.map(row => row.role), ...saved.map(row => row.title)]);
        setRoles([...titles].filter(Boolean).map(name => {
          const disabled = saved.find(row => row.title === name)?.disabled || [];
          return { name, description: "Employee portal", permissions: Object.fromEntries(modules.map(key => [key, !disabled.includes(key)])) };
        }));
      }).catch(() => setError("Unable to load permissions. Refresh to try again."))
      .finally(() => setBusy(false));
  }, []);

  const togglePermission = (index, key) => {
    setSavedMessage(false);
    setRoles(previous => previous.map((row, i) => i === index ?
      { ...row, permissions: { ...row.permissions, [key]: !row.permissions[key] } } : row));
  };

  async function handleSave() {
    setBusy(true);
    setError("");
    try {
      await API.put("/tenant/staff-access", {
        staffAccess: roles.map(row => ({ title: row.name, disabled: modules.filter(key => !row.permissions[key]) })),
      });
      setSavedMessage(true);
    } catch { setError("Unable to save permissions. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Roles & Permissions</h1>
          <p className="mt-1 text-slate-400">
            Choose the self-service modules each employee role can use. Owner access stays unchanged. Employees should sign in again to refresh their menus.
          </p>
        </div>
        <button
          disabled={busy || !roles.length} onClick={handleSave}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20"
        >
          <Save size={16} /> Save Changes
        </button>
      </div>

      {busy && <p>Updating permissions...</p>}
      {error && <p role="alert">{error}</p>}
      {!busy && !error && !roles.length && <p>Add an Employee Role in Masters to configure portal access.</p>}
      {savedMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400 flex items-center gap-2">
          <Check size={16} /> Permissions updated successfully!
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {roles.map((role, rIdx) => (
          <div
            key={role.name}
            className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-400">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{role.name}</h2>
                <p className="text-xs text-slate-400">{role.description}</p>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2.5">
              {Object.entries(role.permissions).map(([perm, granted]) => (
                <label
                  key={perm}
                  className="flex items-center justify-between cursor-pointer rounded-lg p-1.5 hover:bg-slate-800/40"
                >
                  <span className="text-xs font-medium capitalize text-slate-300">
                    {perm} Module
                  </span>
                  <input
                    disabled={busy} type="checkbox"
                    checked={granted}
                    onChange={() => togglePermission(rIdx, perm)}
                    className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
