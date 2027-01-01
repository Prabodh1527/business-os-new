import ListTools from "@/components/common/ListTools";
import API from "@/api/axios";
import { useState, useEffect, useRef } from 'react';
import { FileText, Upload, Search, Download, Trash2 } from 'lucide-react';

const categories = ['All', 'Invoices', 'Payslips', 'Business Documents', 'HR Documents', 'Reports'];

export default function Files() {
  const [page,setPage] = useState(1);
  const [sort,setSort] = useState("Newest");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    API.get("/files").then(res => setFiles(res.data.data))
      .catch(() => setError("Unable to load files. Refresh to try again."))
      .finally(() => setBusy(false));
  }, []);

  async function handleFileUpload(event) {
    const uploads = Array.from(event.target.files || []);
    event.target.value = "";
    setError("");
    setBusy(true);
    try {
      for (const file of uploads) {
        if (!file.size || file.size > 5 * 1024 * 1024) {
          throw new Error(file.name + " must be non-empty and at most 5 MB.");
        }
        const res = await API.post("/files", file, {
          params: { name: file.name, category: activeCategory === "All" ? "Business Documents" : activeCategory },
          headers: { "Content-Type": "application/octet-stream" },
        });
        setFiles(previous => [res.data.data, ...previous]);
      }
    } catch (err) { setError(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }

  async function download(file) {
    try {
      const res = await API.get("/files/" + file.id, { responseType: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(res.data);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { setError("Unable to download that document."); }
  }

  async function deleteFile(id) {
    if (!window.confirm("Permanently delete this file?")) return;
    try {
      await API.delete("/files/" + id);
      setFiles(previous => previous.filter(file => file.id !== id));
    } catch { setError("Unable to delete that document."); }
  }

  const filteredFiles = files.filter((f) => {
    const matchesCat = activeCategory === 'All' || f.category === activeCategory;
    const matchesSearch = f.name.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  if (sort === "Name") filteredFiles.sort((a,b)=>a.name.localeCompare(b.name));
  if (sort === "Oldest") filteredFiles.reverse();
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredFiles.length / 12)));
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Document & File Storage</h1>
          <p className="mt-1 text-slate-400">
            Choose a category before uploading. Each document can be up to 5 MB.
          </p>
        </div>
        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            multiple
            className="hidden"
          />
          <button
            disabled={busy} onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-500"
          >
            <Upload size={17} /> Upload Document
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={()=>{setActiveCategory(cat);setPage(1);}}
              className={`rounded-xl px-4 py-2 text-sm transition ${
                activeCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search size={18} className="absolute left-3 top-3 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={e=>{setSearch(e.target.value);setPage(1);}}
            placeholder="Search documents..."
            className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <ListTools label="files" count={filteredFiles.length} total={files.length} page={currentPage} onPage={setPage} onReset={()=>{setPage(1);setSort("Newest");setSearch("");setActiveCategory("All");}}>
        <select className="rounded-lg bg-slate-800 p-2" aria-label="File order" value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option>Newest</option><option>Oldest</option><option>Name</option></select>
      </ListTools>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {error && <p role="alert" className="col-span-full text-rose-300">{error}</p>}
        {busy ? <p>Loading documents...</p> : filteredFiles.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
            No files found in this category.
          </div>
        ) : (
          filteredFiles.slice((currentPage-1)*12,currentPage*12).map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-slate-700"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                  <FileText size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">{file.name}</h3>
                  <p className="text-xs text-slate-500">
                    {file.category} • {file.size} • {file.date}
                  </p>
                </div>
              </div>
              <button className="ml-auto p-2" aria-label={"Download " + file.name} onClick={() => download(file)}><Download size={16} /></button>
              <button onClick={() => deleteFile(file.id)}
                className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                title="Delete file"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}