import { useEffect, useState } from "react";
import { X } from "lucide-react";

export default function NoticeCenter() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let timer;
    const show = event => {
      clearTimeout(timer);
      setNotice(String(event.detail));
      timer = setTimeout(()=>setNotice(""), 9000);
    };
    window.addEventListener("business:notice", show);
    return () => { clearTimeout(timer); window.removeEventListener("business:notice", show); };
  }, []);
  return <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-5 z-[200] mx-auto max-w-md">
    {notice && <div className="flex items-center gap-3 rounded-xl border border-indigo-400/50 bg-slate-900 p-4 text-sm text-white shadow-2xl">
      <span className="flex-1 break-words">{notice}</span>
      <button aria-label="Dismiss notice" className="p-2" onClick={()=>setNotice("")}><X size={16}/></button>
    </div>}
  </div>;
}
