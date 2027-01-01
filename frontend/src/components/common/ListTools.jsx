import Pagination from "./Pagination";

export default function ListTools({label, count, total, page, onPage, onReset, children}) {
  return <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
    {children}
    <span aria-live="polite">{count} of {total} {label}</span>
    <button type="button" onClick={onReset} className="text-indigo-300">Reset filters</button>
    <Pagination page={page} totalPages={Math.ceil(count/12)} pageSize={12} totalItems={count} onPageChange={onPage}/>
  </div>;
}
