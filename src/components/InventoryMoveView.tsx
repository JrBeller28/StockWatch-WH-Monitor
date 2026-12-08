import { useEffect, useState } from 'react';
import { Download, Search, Truck } from 'lucide-react';
import { buildInventoryMoveCsv, formatNumber } from '../lib/formatters';
import type {
  InventoryMoveItem,
  InventoryMoveKind,
  InventoryMoveSummary,
} from '../lib/types';

interface InventoryMoveViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
  imIpSummary: InventoryMoveSummary;
  imSummary: InventoryMoveSummary;
  generatedAt: string;
}

export function InventoryMoveView({
  selectedArea,
  areas,
  onChangeArea,
  imIpSummary,
  imSummary,
  generatedAt,
}: InventoryMoveViewProps) {
  const [kind, setKind] = useState<InventoryMoveKind>('pengepokan');
  const [routeStatus, setRouteStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<InventoryMoveItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<InventoryMoveSummary>(imIpSummary);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      kind,
      area: selectedArea,
      routeStatus,
      search,
      limit: '350',
      _t: generatedAt,
    });

    fetch(`/api/im?${params.toString()}`, { cache: 'no-store' })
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
  }, [kind, selectedArea, routeStatus, search, generatedAt]);

  const handleDownload = () => {
    const csv = buildInventoryMoveCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-move-${kind}-${selectedArea.toLowerCase()}.csv`;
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
              setKind('pengepokan');
              setRouteStatus('ALL');
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              kind === 'pengepokan'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            IM_IP · Pengepokan ({formatNumber(imIpSummary.totalLines)})
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('reguler');
              setRouteStatus('ALL');
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              kind === 'reguler'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            IM · Reguler ({formatNumber(imSummary.totalLines)})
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

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Dokumen &amp; Baris</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.uniqueDocs)} dok
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatNumber(summary.totalLines)} baris item
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Qty Pindah</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
            {formatNumber(summary.totalQty)} unit
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatNumber(summary.uniqueRoutes)} route pengiriman aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Tonase &amp; Volume</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(summary.totalWeightKg)} kg
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Volume: {formatNumber(summary.totalVolumeM3)} M³
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Tujuan Terbanyak</div>
          <div className="mt-1.5 text-xl font-semibold text-slate-900 truncate">
            {summary.byBranchTo[0]?.branch || '-'}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.byBranchTo[0]
              ? `${formatNumber(summary.byBranchTo[0].count)} baris · ${formatNumber(summary.byBranchTo[0].totalQty)} unit`
              : 'Tidak ada data'}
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
                placeholder="Cari Doc No, SKU, Route, Driver, Nopol..."
                aria-label="Cari Inventory Move"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              aria-label="Filter Area Inventory Move"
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
              aria-label="Filter Status Route"
              value={routeStatus}
              onChange={(e) => setRouteStatus(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Status Route</option>
              {summary.byRouteStatus.map((rs) => (
                <option key={rs.status} value={rs.status}>
                  {rs.status} ({rs.count})
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            {formatNumber(items.length)} / {formatNumber(total)} baris
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-3 font-semibold">Document No</th>
                <th className="px-3.5 py-3 font-semibold">Tgl Move</th>
                <th className="px-3.5 py-3 font-semibold">Dari → Tujuan</th>
                <th className="px-3.5 py-3 font-semibold">Kode SKU</th>
                <th className="px-3.5 py-3 font-semibold">Nama Produk</th>
                <th className="px-3.5 py-3 font-semibold text-right">Qty</th>
                <th className="px-3.5 py-3 font-semibold text-right">Berat (Kg)</th>
                <th className="px-3.5 py-3 font-semibold">Route &amp; Armada</th>
                <th className="px-3.5 py-3 font-semibold">Status Route</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Memuat data Inventory Move...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    <Truck className="h-6 w-6 mx-auto text-slate-300 mb-2" aria-hidden="true" />
                    Tidak ada transaksi Inventory Move untuk filter aktif.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {item.docNo}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {item.movementDate}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-800">
                      <span className="font-medium">{item.branchFrom}</span>
                      <span className="mx-1 text-slate-400">→</span>
                      <span className="font-semibold text-blue-800">{item.branchTo}</span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-900 whitespace-nowrap">
                      {item.productValue}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800 max-w-[220px] truncate">
                      {item.productName}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatNumber(item.movementQty)} {item.uom}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(item.totalWeightKg)}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap">
                      {item.routeNo !== '-' ? (
                        <span>
                          <span className="font-mono font-medium">{item.routeNo}</span>
                          {item.routeDriver !== '-' ? ` · ${item.routeDriver}` : ''}
                          {item.routeVehicle !== '-' ? ` (${item.routeVehicle})` : ''}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-medium text-slate-700">
                      {item.routeStatus}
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
