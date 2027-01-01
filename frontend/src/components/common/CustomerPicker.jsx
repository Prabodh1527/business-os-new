import { useId, useState } from "react";

export default function CustomerPicker({customers, value, onPick, name, readOnly=false}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = value.trim().toLowerCase();
  const matches = customers.filter(row => row.status !== "INACTIVE" &&
    [row.name,row.phone,row.email,row.company].some(field => field?.toLowerCase().includes(query))).slice(0, 8);
  function choose(row) {
    onPick(row);
    setOpen(false);
    setActive(-1);
  }
  return <div className="relative">
    <input role="combobox" aria-label="Customer name" aria-autocomplete="list" aria-expanded={open}
      aria-controls={id} aria-activedescendant={open && active >= 0 ? id+active : undefined}
      autoComplete="off" required name={name} value={value} readOnly={readOnly}
      placeholder="Find by name, phone or email" className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white"
      onFocus={() => !readOnly && setOpen(true)} onBlur={()=>setOpen(false)}
      onChange={e=>{
        const input = e.target.value;
        const exact = customers.filter(c=>c.name === input && c.status !== "INACTIVE");
        onPick(exact.length === 1 ? exact[0] : {name:input});
        setActive(-1);
        setOpen(true);
      }}
      onKeyDown={e=>{
        if (readOnly) return;
        if (e.key === "Escape") setOpen(false);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          setOpen(true);
          setActive(i=>Math.min(matches.length-1,Math.max(0,i+(e.key==="ArrowDown"?1:-1))));
        }
        if (open && e.key === "Enter" && matches[active]) {
          e.preventDefault();
          choose(matches[active]);
        }
      }}/>
    {open && <div id={id} role="listbox" className="absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-auto rounded-xl border border-slate-700 bg-slate-900 p-1 shadow-xl">
      {matches.map((row,i)=><div key={row._id} role="option" id={id+i} aria-selected={active===i}
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(row)}
        className={"cursor-pointer rounded-lg p-2 text-sm text-white hover:bg-slate-700 "+(i===active?"bg-indigo-700":"")}>
        {row.name}<span className="block truncate text-xs text-slate-300">{[row.company,row.phone,row.email].filter(Boolean).join(" · ")}</span>
      </div>)}
      {!matches.length && <p className="p-3 text-xs text-slate-300">No matching contact. Enter a name for a one-time customer.</p>}
    </div>}
  </div>;
}
