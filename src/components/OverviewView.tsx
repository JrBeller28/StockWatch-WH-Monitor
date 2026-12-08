import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Info,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { formatNumber } from '../lib/formatters';
import type { DashboardSummaryResponse } from '../lib/types';
import type { NavTab } from './Sidebar';

interface OverviewViewProps {
  data: DashboardSummaryResponse;
  selectedArea: string;
  onSelectArea: (area: string) => void;
  onNavigateTab: (tab: NavTab) => void;
}

export function OverviewView({
  data,
  selectedArea,
  onSelectArea,
  onNavigateTab,
}: OverviewViewProps) {
  const activeSheetCount = data.sheetStatuses.filter((s) => s.available).length;

  return (
    <div className="space-y-6">
      {/* 4 Primary KPI Cards */}
      <section aria-label="Ringkasan Utama Workbook" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('mts2')}
          className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Stok Sistem (MTS2)</span>
            <Database className="h-4 w-4 text-blue-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(data.mts2Summary.totalRows)} baris
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
            Total saldo: {formatNumber(data.mts2Summary.totalLastQty)} · Unreg Master:{' '}
            {formatNumber(data.mts2Summary.unregisteredInMasterCount)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('pok')}
          className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>POK Menggantung (Update MTS POK)</span>
            <ArrowLeftRight className="h-4 w-4 text-red-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-red-700">
            {formatNumber(data.pokSummary.hangingSkuCount)} SKU
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
            Tanpa dok: {formatNumber(data.pokSummary.noDocCount)} · Link IM_IP:{' '}
            {formatNumber(data.pokSummary.linkedToImIpCount)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('im')}
          className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Inventory Move (IM_IP &amp; IM)</span>
            <Truck className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(data.imIpSummary.uniqueDocs + data.imSummary.uniqueDocs)} dok
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
            IM_IP: {formatNumber(data.imIpSummary.totalLines)} brs · IM:{' '}
            {formatNumber(data.imSummary.totalLines)} brs
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('co')}
          className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Surat Jalan (CO) &amp; Outstanding</span>
            <PackageCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatNumber(data.coSummary.totalRows)} baris CO
          </div>
          <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums">
            POD: {formatNumber(data.coSummary.podCompleteCount)}/{formatNumber(data.coSummary.totalRows)} · Tarikan:{' '}
            {formatNumber(data.tarikanSummary.total)}
          </div>
        </button>
      </section>

      {/* Cross-Sheet Insights */}
      {data.overviewInsights.length > 0 && (
        <section aria-label="Temuan Lintas Sheet" className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Temuan Lintas Sheet Workbook
              </h2>
              <p className="text-xs text-slate-500">
                Korelasi otomatis antara MTS2, Update MTS POK, IM_IP, CO, Tarikan, dan Master_Produk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('ai')}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-blue-200 bg-blue-50 text-xs font-medium text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              <span>Tanya Analis AI</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.overviewInsights.map((ins) => {
              const Icon =
                ins.severity === 'critical'
                  ? AlertCircle
                  : ins.severity === 'warning'
                    ? AlertTriangle
                    : Info;
              const borderAccent =
                ins.severity === 'critical'
                  ? 'border-l-red-600'
                  : ins.severity === 'warning'
                    ? 'border-l-amber-500'
                    : 'border-l-blue-600';
              const iconColor =
                ins.severity === 'critical'
                  ? 'text-red-600'
                  : ins.severity === 'warning'
                    ? 'text-amber-600'
                    : 'text-blue-600';

              return (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => ins.targetTab && onNavigateTab(ins.targetTab as NavTab)}
                  className={`text-left border border-slate-200 border-l-4 ${borderAccent} rounded-lg p-3.5 hover:bg-slate-50 transition-colors`}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">{ins.title}</div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ins.detail}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Area Breakdown Table */}
      <section aria-label="Rekap Per Area" className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Agregasi Data per Area / Cabang
            </h2>
            <p className="text-xs text-slate-500">
              Klik baris area untuk memfilter seluruh dashboard ke area tersebut.
            </p>
          </div>
          {selectedArea !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectArea('ALL')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              Reset ke Semua Area
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Area</th>
                <th className="px-4 py-3 font-semibold text-right">Baris MTS2</th>
                <th className="px-4 py-3 font-semibold text-right">Total Saldo MTS2</th>
                <th className="px-4 py-3 font-semibold text-right">POK Menggantung</th>
                <th className="px-4 py-3 font-semibold text-right">POK Tanpa Dok</th>
                <th className="px-4 py-3 font-semibold text-right">IM_IP</th>
                <th className="px-4 py-3 font-semibold text-right">IM Reguler</th>
                <th className="px-4 py-3 font-semibold text-right">Tarikan</th>
                <th className="px-4 py-3 font-semibold text-right">CO (Pending POD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.areaOverview.map((row) => {
                const isSelected = selectedArea !== 'ALL' && selectedArea.toLowerCase() === row.area.toLowerCase();
                return (
                  <tr
                    key={row.area}
                    onClick={() => onSelectArea(isSelected ? 'ALL' : row.area)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                      {row.area}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(row.mts2SkuCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatNumber(row.mts2TotalQty)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700 font-medium">
                      {formatNumber(row.pokHangingCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-700 font-semibold">
                      {formatNumber(row.pokNoDocCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(row.imIpCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(row.imRegulerCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(row.tarikanDocsCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(row.coRowsCount)} ({formatNumber(row.coPendingPodCount)})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 11-Sheet Sync Matrix */}
      <section aria-label="Status Sheet Workbook" className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar Sheet Aktif pada Workbook Google Sheets
              </h2>
              <p className="text-xs text-slate-500">
                {activeSheetCount} dari {data.sheetStatuses.length} sheet tersinkronisasi langsung dari workbook utama.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Periode MTS2: {data.botInfo.mts2Period}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Nama Sheet</th>
                <th className="px-4 py-2.5 font-semibold">Kelompok</th>
                <th className="px-4 py-2.5 font-semibold">GID</th>
                <th className="px-4 py-2.5 font-semibold text-right">Baris Terbaca</th>
                <th className="px-4 py-2.5 font-semibold">Keterangan / Update</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sheetStatuses.map((s) => (
                <tr key={s.tabName} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                    {s.tabName}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{s.category}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">{s.gid}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatNumber(s.rowCount)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                    {s.lastUpdated}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {s.available ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tersinkron</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gagal</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
