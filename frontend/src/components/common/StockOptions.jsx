import { useEffect, useState } from "react";
import API from "@/api/axios";
import { useMasterOptions } from "@/hooks/useMasterOptions";

export default function StockOptions() {
  const units = useMasterOptions("Units of Measurement");
  const [options, setOptions] = useState({suppliers:[], tax:[]});
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    const config = {signal:controller.signal};
    Promise.all([API.get("/suppliers",config),API.get("/masters?type=Tax",config)])
      .then(([suppliers,tax])=>setOptions({suppliers:suppliers.data.data, tax:tax.data.data}))
      .catch(()=>{ if (!controller.signal.aborted) setFailed(true); });
    return ()=>controller.abort();
  },[]);
  return <>
    <datalist id="unit-options">{units.map(unit=><option key={unit}>{unit}</option>)}</datalist>
    <datalist id="stock-suppliers">{options.suppliers.map(row=><option key={row._id} value={row.name}>{row.company || row.phone}</option>)}</datalist>
    <datalist id="stock-tax">{options.tax.map(row=><option key={row._id} value={row.value}>{row.name}</option>)}</datalist>
    {failed && <p role="alert" className="text-sm text-amber-300">Supplier and tax suggestions unavailable. You can enter values manually.</p>}
  </>;
}
