import { useEffect, useState } from "react";
import API from "@/api/axios";

const fields = [
  ["street", "Street address", "street-address"],
  ["city", "City", "address-level2"],
  ["state", "State / region", "address-level1"],
  ["postalCode", "Postal code", "postal-code"],
  ["country", "Country", "country-name"],
];

export default function AddressFields({address, onChange}) {
  const [locations, setLocations] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    API.get("/customers", {signal:controller.signal})
      .then(({data}) => setLocations(data.data.map(row=>row.address).filter(Boolean)))
      .catch(() => {}); // Native address entry remains available offline.
    return () => controller.abort();
  }, []);
  return fields.map(([field, label, autocomplete]) => {
    const values = ["city","state","country"].includes(field)
      ? [...new Set(locations.map(row=>row[field]).filter(value=>typeof value === "string" && value))].sort() : [];
    return <label key={field} className={"text-sm text-slate-300 " + (field === "street" ? "md:col-span-2" : "")}>
      {label}
      <input name={"address."+field} autoComplete={autocomplete} value={address[field] || ""}
        list={values.length ? "address-"+field : undefined}
        onChange={event=>onChange({...address, [field]:event.target.value})}
        className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white" />
      {values.length > 0 && <datalist id={"address-"+field}>{values.map(value=><option key={value}>{value}</option>)}</datalist>}
    </label>;
  });
}
