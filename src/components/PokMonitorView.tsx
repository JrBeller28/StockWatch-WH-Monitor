import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Download,
  Search,
} from 'lucide-react';
import {
  buildPokCsv,
  buildPokLedgerCsv,
  formatNumber,
  formatSignedNumber,
  pokStatusLabel,
} from '../lib/formatters';
import type {
  PokAnalysisSummary,
  PokItem,
  PokLedgerItem,
} from '../lib/types';

interface PokMonitorViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
  initialSummary: PokAnalysisSummary;
  pokLedgerCount: number;
  generatedAt: string;
}

export function PokMonitorView({
  selectedArea,
  areas,
  onChangeArea,
  initialSummary,
  pokLedgerCount,
  generatedAt,
}: PokMonitorViewProps) {
  const [subTab, setSubTab] = useState<'update_pok' | 'ledger_data'>('update_pok');
  const [auditStatusFilter, setAuditStatusFilter] = useState<string>('HANGING');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<PokItem[]>([]);
  const [total, setTotal] = useState(0);
  const [analysis, setAnalysis] = useState<PokAnalysisSummary>(initialSummary);
  const [loading, setLoading] = useState(true);

  const [ledgerItems, setLedgerItems] = useState<PokLedgerItem[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerQty, setLedgerQty] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (subTab === 'update_pok') {
      setLoading(true);
      const params = new URLSearchParams({
        area: selectedArea,
        auditStatus: auditStatusFilter,
        search,
        limit: '500',
        _t: generatedAt,
      });

      fetch(`/api/pok?${params.toString()}`, { cache: 'no-store' })
        .then((res) => res.json())
        .then((json) => {
          if (!cancelled) {
            setItems(json.items || []);
            setTotal(json.total || 0);
            if (json.analysis) setAnalysis(json.analysis);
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
    } else {
      setLedgerLoading(true);
      const params = new URLSearchParams({
        area: selectedArea,
        search,
        limit: '400',
        _t: generatedAt,
      });

      fetch(`/api/pok-ledger?${params.toString()}`, { cache: 'no-store' })
        .then((res) => res.json())
        .then((json) => {
          if (!cancelled) {
            setLedgerItems(json.items || []);
            setLedgerTotal(json.total || 0);
            setLedgerQty(json.totalQty || 0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLedgerItems([]);
            setLedgerTotal(0);
            setLedgerQty(0);
          }
        })
        .finally(() => {
          if (!cancelled) setLedgerLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [subTab, selectedArea, auditStatusFilter, search, generatedAt]);

  const handleDownloadCsv = () => {
    const csv = subTab === 'update_pok' ? buildPokCsv(items) : buildPokLedgerCsv(ledgerItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      subTab === 'update_pok'
        ? `update-mts-pok-${selectedArea.toLowerCase()}.csv`
        : `ledger-data-pok-${selectedArea.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxBranchHanging = Math.max(...analysis.byBranch.map((b) => b.totalLastQty), 1);

  return (
    <div className="space-y-6">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('update_pok')}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'update_pok'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Update MTS POK ({formatNumber(analysis.totalRows)})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ledger_data')}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'ledger_data'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Ledger Sheet Data ({formatNumber(pokLedgerCount)})
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={subTab === 'update_pok' ? items.length === 0 : ledgerItems.length === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
      </div>

      {subTab === 'update_pok' ? (
        <>
          {/* KPI Cards */}
          <section aria-label="Ringkasan Data POK" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Stok POK Menggantung</span>
                <ArrowLeftRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {formatNumber(analysis.hangingSkuCount)} SKU
              </div>
              <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
                Total saldo: {formatNumber(analysis.totalHangingQty)} unit
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Tanpa Dokumen MM (Kritis)</span>
                <AlertOctagon className="h-4 w-4 text-red-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-red-700">
                {formatNumber(analysis.noDocCount)} SKU
              </div>
              <div className="mt-1.5 text-xs text-slate-600">
                Last Qty ada, No. Document tidak ditemukan
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Selisih Parsial (Last vs Move)</span>
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-700">
                {formatNumber(analysis.partialMismatchCount)} SKU
              </div>
              <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
                Total selisih abs: {formatNumber(analysis.totalAbsSelisih)} unit
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Terhubung ke Route IM_IP</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-700">
                {formatNumber(analysis.linkedToImIpCount)} baris
              </div>
              <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
                Siap terima: {formatNumber(analysis.readyToReceiveCount)} SKU
              </div>
            </div>
          </section>

          {/* Aging & Branch Breakdown */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <h2>Umur Transit POK (Aging)</h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Distribusi umur berdasarkan Movement Date pada Update MTS POK.
              </p>

              <div className="mt-4 space-y-2.5 text-xs">
                {[
                  { label: '≤ 7 Hari', count: analysis.aging.lt7Days, color: 'text-emerald-700' },
                  { label: '8 – 14 Hari', count: analysis.aging.d7To14, color: 'text-blue-700' },
                  { label: '15 – 30 Hari', count: analysis.aging.d15To30, color: 'text-amber-700' },
                  { label: '> 30 Hari (Macet)', count: analysis.aging.gt30Days, color: 'text-red-700' },
                  { label: 'Tanggal Tidak Diketahui', count: analysis.aging.unknownDate, color: 'text-slate-600' },
                ].map((bucket) => (
                  <div
                    key={bucket.label}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-700">{bucket.label}</span>
                    <span className={`font-mono tabular-nums font-semibold ${bucket.color}`}>
                      {formatNumber(bucket.count)} SKU
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Sebaran Stok POK per Cabang / Area
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Klik nama cabang untuk memfilter tabel detail POK di bawah.
              </p>

              <div className="mt-4 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {analysis.byBranch.map((b) => {
                  const pct = Math.max(4, Math.round((b.totalLastQty / maxBranchHanging) * 100));
                  return (
                    <button
                      key={b.cabang}
                      type="button"
                      onClick={() => onChangeArea(b.cabang === selectedArea ? 'ALL' : b.cabang)}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-900 group-hover:text-blue-700">
                          {b.cabang}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {formatNumber(b.hangingRows)} SKU · {formatNumber(b.totalLastQty)} unit
                          {b.noDocRows > 0 ? ` (${b.noDocRows} tanpa dok)` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-800 group-hover:bg-blue-700 transition-colors"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari SKU, Locator, Dok MM, Route, Driver..."
                    aria-label="Cari Data POK"
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <select
                  aria-label="Filter Area POK"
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
                  aria-label="Filter Status Audit POK"
                  value={auditStatusFilter}
                  onChange={(e) => setAuditStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                >
                  <option value="HANGING">Semua Menggantung</option>
                  <option value="tanpa_dokumen">Tanpa Dokumen MM</option>
                  <option value="selisih_parsial">Selisih Parsial</option>
                  <option value="siap_terima">Siap Diterima</option>
                  <option value="clear">Selesai (Clear)</option>
                  <option value="ALL">Semua Baris POK</option>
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
                    <th className="px-3.5 py-3 font-semibold">Cabang</th>
                    <th className="px-3.5 py-3 font-semibold">Locator POK</th>
                    <th className="px-3.5 py-3 font-semibold">Search Key</th>
                    <th className="px-3.5 py-3 font-semibold">Nama Barang</th>
                    <th className="px-3.5 py-3 font-semibold text-right">Last Qty</th>
                    <th className="px-3.5 py-3 font-semibold text-right">Move Qty</th>
                    <th className="px-3.5 py-3 font-semibold text-right">Selisih</th>
                    <th className="px-3.5 py-3 font-semibold">No. Document</th>
                    <th className="px-3.5 py-3 font-semibold">Route / Driver (IM_IP)</th>
                    <th className="px-3.5 py-3 font-semibold text-right">Umur</th>
                    <th className="px-3.5 py-3 font-semibold">Status Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                        Memuat data Update MTS POK...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                        Tidak ada baris POK yang cocok dengan filter aktif.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {item.cabang}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {item.locator}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-blue-700 font-medium whitespace-nowrap">
                          {item.searchKey}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-800 max-w-[200px] truncate">
                          {item.name}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatNumber(item.lastQty)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {formatNumber(item.moveQty)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${
                            Math.abs(item.selisih) >= 0.01 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatSignedNumber(item.selisih)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {item.docNo || '-'}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">
                          {item.linkedImIpRouteNo ? (
                            <span className="font-mono text-blue-700">
                              {item.linkedImIpRouteNo}
                              {item.linkedImIpDriver ? ` · ${item.linkedImIpDriver}` : ''}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {item.agingDays !== null ? `${item.agingDays} hr` : '-'}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 font-medium whitespace-nowrap ${
                            item.auditStatus === 'tanpa_dokumen'
                              ? 'text-red-700'
                              : item.auditStatus === 'selisih_parsial'
                                ? 'text-amber-700'
                                : item.auditStatus === 'siap_terima'
                                  ? 'text-blue-700'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {pokStatusLabel(item.auditStatus)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        /* Sub-tab: Ledger Sheet Data */
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari Locator, Search Key, Nama Barang..."
                  aria-label="Cari Ledger Sheet Data"
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <select
                aria-label="Filter Area Ledger Data"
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
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-600">
              {formatNumber(ledgerItems.length)} / {formatNumber(ledgerTotal)} baris · Saldo:{' '}
              <span className="font-semibold text-slate-900">{formatNumber(ledgerQty)}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Area (Locator)</th>
                  <th className="px-3.5 py-3 font-semibold">Locator</th>
                  <th className="px-3.5 py-3 font-semibold">Search Key</th>
                  <th className="px-3.5 py-3 font-semibold">Nama Barang</th>
                  <th className="px-3.5 py-3 font-semibold">UOM</th>
                  <th className="px-3.5 py-3 font-semibold text-right">Start</th>
                  <th className="px-3.5 py-3 font-semibold text-right">MatTO+</th>
                  <th className="px-3.5 py-3 font-semibold text-right">MatFrom-</th>
                  <th className="px-3.5 py-3 font-semibold text-right">Last Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerLoading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      Memuat Ledger sheet Data...
                    </td>
                  </tr>
                ) : ledgerItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada baris Ledger pada sheet Data untuk filter ini.
                    </td>
                  </tr>
                ) : (
                  ledgerItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {item.cabang}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {item.locator}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-blue-700 font-medium whitespace-nowrap">
                        {item.searchKey}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800 max-w-[240px] truncate">
                        {item.name}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">{item.uom}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(item.startQty)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                        {formatNumber(item.matToPlus)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {formatNumber(item.matFromMinus)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatNumber(item.lastQty)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
