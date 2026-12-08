import {
  ArrowLeftRight,
  Boxes,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  PackageSearch,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import type { BotInfo } from '../lib/types';

export type NavTab =
  | 'overview'
  | 'mts2'
  | 'pok'
  | 'im'
  | 'outstanding'
  | 'co'
  | 'master'
  | 'ai';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  botInfo?: BotInfo;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  sublabel: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'Ringkasan Workbook',
    sublabel: 'Ikhtisar 11 sheet & area',
    icon: LayoutDashboard,
  },
  {
    id: 'mts2',
    label: 'Stok Sistem (MTS2)',
    sublabel: 'Saldo & mutasi gudang',
    icon: Database,
  },
  {
    id: 'pok',
    label: 'Data POK & Ledger',
    sublabel: 'Update MTS POK & Data',
    icon: ArrowLeftRight,
  },
  {
    id: 'im',
    label: 'Inventory Move',
    sublabel: 'Sheet IM_IP & IM',
    icon: Truck,
  },
  {
    id: 'outstanding',
    label: 'Dokumen Outstanding',
    sublabel: 'Sheet Tarikan & OUT1',
    icon: FileSpreadsheet,
  },
  {
    id: 'co',
    label: 'Surat Jalan (CO)',
    sublabel: 'Monitor SJ, POD & Faktur',
    icon: PackageSearch,
  },
  {
    id: 'master',
    label: 'MMR & Master Produk',
    sublabel: 'MMR_iDempiere & Master',
    icon: Boxes,
  },
  {
    id: 'ai',
    label: 'Analis AI',
    sublabel: 'Tanya analisis lintas sheet',
    icon: Sparkles,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  botInfo,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 w-64">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white shrink-0">
            <Boxes className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="font-semibold text-base tracking-tight text-slate-900 whitespace-nowrap">
            StockWatch
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Menu Laporan Workbook" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-300' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium leading-tight whitespace-nowrap truncate">
                  {item.label}
                </div>
                <div
                  className={`text-xs leading-tight mt-0.5 truncate ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {item.sublabel}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {botInfo && (
        <div className="border-t border-slate-200 px-4 py-3.5 text-xs text-slate-600 space-y-1.5 bg-slate-50/70">
          <div className="font-medium text-slate-800">Tarikan Sheet Terbaru</div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Info / IM_IP</span>
            <span className="font-mono tabular-nums text-slate-800 truncate">
              {botInfo.lastUpdated || '-'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">MTS2</span>
            <span className="font-mono tabular-nums text-slate-800 truncate">
              {botInfo.mts2PulledAt || '-'}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
