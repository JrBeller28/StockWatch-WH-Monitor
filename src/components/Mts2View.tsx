import { useEffect, useState } from 'react';
import { Database, Download, Search } from 'lucide-react';
import {
  buildMts2Csv,
  formatNumber,
  type Mts2SortOption,
  type Mts2StockFilter,
} from '../lib/formatters';
import type { Mts2Item } from '../lib/types';

interface Mts2ViewProps {
  selectedArea: string;
  areas: string[];
  whTypes: string[];
  onChangeArea: (area: string) => void;
  generatedAt: string;
  onInspectMts2: (item: Mts2Item) => void;
}

export function Mts2View({
  selectedArea,
  areas,
  whTypes,
  onChangeArea,
  generatedAt,
  onInspectMts2,
}: Mts2ViewProps) {
  const [whType, setWhType] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<Mts2StockFilter>('POSITIVE');
  const [sortBy, setSortBy] = useState<Mts2SortOption>('QTY_DESC');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<Mts2Item[]>([]);
  const [total, setTotal] = useState(0);
  const [totalQty, setTotalQty] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const params = new URLSearchParams({
      area: selectedArea,
      whType,
      stockFilter,
      sortBy,
      search,
      limit: '400',
      _t: generatedAt,
    });

    fetch(`/api/mts2?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) {
          setItems(json.items || []);
          setTotal(json.total || 0);
          setTotalQty(json.totalQty || 0);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setTotal(0);
          setTotalQty(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedArea, whType, stockFilter, sortBy, search, generatedAt]);

  const handleDownload = () => {
    const csv = buildMts2Csv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mts2-${selectedArea.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <section aria-label="Ringkasan Filter MTS2" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Baris Cocok (MTS2)</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(total)} baris
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Menampilkan {formatNumber(items.length)} baris pertama
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Last Qty (Terfilter)</div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
            {formatNumber(totalQty)} unit
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Akumulasi saldo akhir sesuai filter aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Inspeksi Detail Mutasi</div>
          <div className="mt-1.5 text-sm font-medium text-slate-800">
            Klik baris tabel untuk melihat 14 kolom mutasi
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Start, MR Ext/Int, CR+, MatTO+, Prod+, Ship, Adj+, Last Qty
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
                placeholder="Cari Search Key, Nama, Locator..."
                aria-label="Cari data MTS2"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              aria-label="Filter Area MTS2"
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
              aria-label="Filter WH Type"
              value={whType}
              onChange={(e) => setWhType(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua WH Type ({whTypes.length})</option>
              {whTypes.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Kondisi Stok"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as Mts2StockFilter)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="POSITIVE">Stok &gt; 0</option>
              <option value="ALL">Semua Saldo (termasuk 0)</option>
              <option value="ZERO">Stok = 0</option>
              <option value="NEGATIVE">Stok Minus (&lt; 0)</option>
              <option value="UNREGISTERED">Belum di Master_Produk</option>
            </select>

            <select
              aria-label="Urutkan MTS2"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as Mts2SortOption)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="QTY_DESC">Last Qty Terbesar</option>
              <option value="QTY_ASC">Last Qty Terkecil</option>
              <option value="SKU_ASC">Search Key (A–Z)</option>
            </select>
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

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3.5 py-3 font-semibold">Area</th>
                <th className="px-3.5 py-3 font-semibold">WH Type</th>
                <th className="px-3.5 py-3 font-semibold">Locator</th>
                <th className="px-3.5 py-3 font-semibold">Search Key</th>
                <th className="px-3.5 py-3 font-semibold">Nama Produk</th>
                <th className="px-3.5 py-3 font-semibold">UOM</th>
                <th className="px-3.5 py-3 font-semibold text-right">Start</th>
                <th className="px-3.5 py-3 font-semibold text-right">Prod+</th>
                <th className="px-3.5 py-3 font-semibold text-right">Ship Ext-</th>
                <th className="px-3.5 py-3 font-semibold text-right">Last Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    Memuat data sheet MTS2...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    <Database className="h-6 w-6 mx-auto text-slate-300 mb-2" aria-hidden="true" />
                    Tidak ada baris MTS2 yang cocok dengan filter tersebut.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onInspectMts2(item)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {item.area}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {item.whType}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {item.locator}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-blue-700 whitespace-nowrap">
                      {item.searchKey}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800 max-w-[260px] truncate">
                      {item.name}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">{item.uom}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(item.startQty)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                      {formatNumber(item.prodPlus)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(item.shipExtMinus)}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        item.lastQty < 0 ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {formatNumber(item.lastQty)}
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
