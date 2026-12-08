import { useEffect, useState } from 'react';
import { Download, PackageSearch, Search } from 'lucide-react';
import { buildCoCsv, formatNumber } from '../lib/formatters';
import type { CoItem, CoSummary } from '../lib/types';

interface CoMonitorViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
  initialSummary: CoSummary;
  coDateRange: string;
  generatedAt: string;
}

export function CoMonitorView({
  selectedArea,
  areas,
  onChangeArea,
  initialSummary,
  coDateRange,
  generatedAt,
}: CoMonitorViewProps) {
  const [stage, setStage] = useState('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<CoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<CoSummary>(initialSummary);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      area: selectedArea,
      stage,
      search,
      limit: '350',
      _t: generatedAt,
    });

    fetch(`/api/co?${params.toString()}`, { cache: 'no-store' })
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
  }, [selectedArea, stage, search, generatedAt]);

  const handleDownload = () => {
    const csv = buildCoCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `co-status-sj-${selectedArea.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Order &amp; Surat Jalan (CO)</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.uniqueSjCount)} SJ
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatNumber(summary.uniqueSoCount)} SO · {formatNumber(summary.totalRows)} baris ({coDateRange})
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">SJ Complete</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {formatNumber(summary.sjCompleteCount)} baris
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Draft: {formatNumber(summary.sjDraftCount)} · InProgress: {formatNumber(summary.sjInProgressCount)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">POD / E-POD Lengkap</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
            {formatNumber(summary.podCompleteCount)} baris
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Belum POD: {formatNumber(summary.totalRows - summary.podCompleteCount)} baris
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Faktur &amp; Total Volume</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.fakturCount)} faktur
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Total Volume: {formatNumber(summary.totalVolume)}
          </div>
        </div>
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
                placeholder="Cari SO, Surat Jalan, Customer, Kode, PIC..."
                aria-label="Cari Data CO"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              aria-label="Filter Area CO"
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

            <select
              aria-label="Filter Tahap CO"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Tahap</option>
              <option value="PENDING_POD">Belum POD / E-POD</option>
              <option value="SJ_COMPLETE">Sudah SJ Complete</option>
              <option value="POD_COMPLETE">Sudah POD / E-POD</option>
              <option value="PENDING_FAKTUR">Belum Faktur</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {formatNumber(items.length)} / {formatNumber(total)} baris
            </span>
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-3 font-semibold">Area</th>
                <th className="px-3.5 py-3 font-semibold">Sales Order</th>
                <th className="px-3.5 py-3 font-semibold">Surat Jalan</th>
                <th className="px-3.5 py-3 font-semibold">Tgl SJ</th>
                <th className="px-3.5 py-3 font-semibold">Business Partner</th>
                <th className="px-3.5 py-3 font-semibold">Kode Barang</th>
                <th className="px-3.5 py-3 font-semibold">Nama Produk</th>
                <th className="px-3.5 py-3 font-semibold text-right">Volume</th>
                <th className="px-3.5 py-3 font-semibold">SJ Complete</th>
                <th className="px-3.5 py-3 font-semibold">POD / E-POD</th>
                <th className="px-3.5 py-3 font-semibold">Faktur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                    Memuat data sheet CO...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                    <PackageSearch className="h-6 w-6 mx-auto text-slate-300 mb-2" aria-hidden="true" />
                    Tidak ada baris CO untuk filter aktif.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {item.areaNormalized}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                      {item.salesOrder}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-blue-700 whitespace-nowrap">
                      {item.suratJalan || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {item.sjDate || '-'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800 max-w-[180px] truncate">
                      {item.businessPartner}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {item.kodeBarang}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800 max-w-[200px] truncate">
                      {item.nama}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {formatNumber(item.totalVolume)}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 font-medium whitespace-nowrap ${
                        item.isSjComplete ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.isSjComplete ? 'Complete' : 'Pending'}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 font-medium whitespace-nowrap ${
                        item.isPodComplete ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.isPodComplete ? 'Sudah POD' : 'Belum POD'}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {item.faktur || '-'}
                    </td>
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
