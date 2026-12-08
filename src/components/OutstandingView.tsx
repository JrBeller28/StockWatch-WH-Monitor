import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Search } from 'lucide-react';
import { buildOutstandingCsv, formatNumber } from '../lib/formatters';
import type {
  OutstandingDoc,
  OutstandingSource,
  OutstandingSummary,
} from '../lib/types';

interface OutstandingViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
  tarikanSummary: OutstandingSummary;
  out1Summary: OutstandingSummary;
  generatedAt: string;
}

export function OutstandingView({
  selectedArea,
  areas,
  onChangeArea,
  tarikanSummary,
  out1Summary,
  generatedAt,
}: OutstandingViewProps) {
  const [source, setSource] = useState<OutstandingSource>('tarikan');
  const [menu, setMenu] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<OutstandingDoc[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<OutstandingSummary>(tarikanSummary);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      source,
      area: selectedArea,
      menu,
      status,
      search,
      limit: '400',
      _t: generatedAt,
    });

    fetch(`/api/outstanding?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) {
          setItems(json.items || []);
          setTotal(json.total || 0);
          if (json.summary) setSummary(json.summary);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, selectedArea, menu, status, search, generatedAt]);

  const handleDownload = () => {
    const csv = buildOutstandingCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `outstanding-${source}-${selectedArea.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSource('tarikan');
              setMenu('ALL');
              setStatus('ALL');
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              source === 'tarikan'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Sheet Tarikan ({formatNumber(tarikanSummary.total)})
          </button>
          <button
            type="button"
            onClick={() => {
              setSource('out1');
              setMenu('ALL');
              setStatus('ALL');
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              source === 'out1'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Sheet OUT1 · Semua Menu ERP ({formatNumber(out1Summary.total)})
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={items.length === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
      </div>

      {/* Menu Distribution Grid */}
      <section aria-label="Distribusi Menu Outstanding" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {summary.byMenu.slice(0, 10).map((m) => {
          const isActive = menu === m.menu;
          return (
            <button
              key={m.menu}
              type="button"
              onClick={() => setMenu(isActive ? 'ALL' : m.menu)}
              className={`text-left rounded-lg border p-3.5 transition-colors ${
                isActive
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-medium text-slate-600 truncate">{m.menu}</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                {formatNumber(m.count)}
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter & Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari No. Dokumen, Created By, Menu..."
                aria-label="Cari Dokumen Outstanding"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {source === 'tarikan' && (
              <select
                aria-label="Filter Area Tarikan"
                value={selectedArea}
                onChange={(e) => onChangeArea(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">Semua Area</option>
                {areas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter Menu ERP"
              value={menu}
              onChange={(e) => setMenu(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Menu</option>
              {summary.byMenu.map((m) => (
                <option key={m.menu} value={m.menu}>
                  {m.menu} ({m.count})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Status Dokumen"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Status</option>
              {summary.byStatus.map((s) => (
                <option key={s.status} value={s.status}>
                  {s.status} ({s.count})
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            {formatNumber(items.length)} / {formatNumber(total)} dok
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Area</th>
                <th className="px-4 py-3 font-semibold">Menu ERP</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">No. Dokumen</th>
                <th className="px-4 py-3 font-semibold">Tanggal Dokumen</th>
                <th className="px-4 py-3 font-semibold">Created By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Memuat dokumen outstanding...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    <FileSpreadsheet className="h-6 w-6 mx-auto text-slate-300 mb-2" aria-hidden="true" />
                    Tidak ada dokumen outstanding untuk filter ini.
                  </td>
                </tr>
              ) : (
                items.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {doc.area}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">{doc.menu}</td>
                    <td
                      className={`px-4 py-2.5 font-medium whitespace-nowrap ${
                        doc.status.toLowerCase().includes('draft') ? 'text-amber-700' : 'text-blue-700'
                      }`}
                    >
                      {doc.status}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {doc.docNo}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {doc.docDate}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{doc.createdBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
