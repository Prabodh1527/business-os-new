import { useState } from "react";
import Pagination from "./Pagination";

export default function PagedRows({ rows, children, pageSize = 20 }) {
  const [position, setPosition] = useState(null);
  const key = JSON.stringify(rows.map(row => row._id ?? row.id ?? row.invoiceNumber));
  const totalPages = Math.ceil(rows.length / pageSize);
  const page = position?.key === key ? position.page : 1;
  const start = (page - 1) * pageSize;
  return <>
    {rows.slice(start, start + pageSize).map((row, i) => children(row, start + i))}
    {totalPages > 1 && <tr><td colSpan={100} className="px-4 pb-4">
      <Pagination page={page} totalPages={totalPages} totalItems={rows.length}
        pageSize={pageSize} onPageChange={next => setPosition({ key, page: next })} />
    </td></tr>}
  </>;
}
