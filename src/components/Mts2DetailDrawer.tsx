import { X } from 'lucide-react';
import { formatNumber } from '../lib/formatters';
import type { Mts2Item } from '../lib/types';

interface Mts2DetailDrawerProps {
  item: Mts2Item | null;
  onClose: () => void;
}

export function Mts2DetailDrawer({ item, onClose }: Mts2DetailDrawerProps) {
  if (!item) return null;

  const movements: Array<{ label: string; value: number; highlight?: boolean }> = [
    { label: 'Start Qty', value: item.startQty },
    { label: 'MR External (+)', value: item.mrExternal },
    { label: 'MR Internal (+)', value: item.mrInternal },
    { label: 'CR+ (Customer Return)', value: item.crPlus },
    { label: 'MatTO+ (Material Transfer In)', value: item.matToPlus },
    { label: 'Prod+ (Production In)', value: item.prodPlus },
    { label: 'Ship Ext- (Shipment External)', value: item.shipExtMinus },
    { label: 'Ship Int- (Shipment Internal)', value: item.shipIntMinus },
    { label: 'VendRet- (Vendor Return)', value: item.vendRetMinus },
    { label: 'MatFrom- (Transfer Out)', value: item.matFromMinus },
    { label: 'P- (Production Out)', value: item.pMinus },
    { label: 'Adj+ (Adjustment)', value: item.adjPlus },
    { label: 'Internal Use', value: item.internalUse },
    { label: 'Last Qty (Saldo Akhir)', value: item.lastQty, highlight: true },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Detail Mutasi MTS2">
      <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-mono text-blue-700 font-semibold">{item.searchKey}</div>
            <h2 className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">{item.name}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {item.area} · {item.locator}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail SKU"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
            <div>
              <span className="text-slate-500">WH Group</span>
              <div className="font-medium text-slate-900 mt-0.5">{item.whGroup}</div>
            </div>
            <div>
              <span className="text-slate-500">WH Type</span>
              <div className="font-mono font-medium text-slate-900 mt-0.5">{item.whType}</div>
            </div>
            <div>
              <span className="text-slate-500">Parent Group</span>
              <div className="font-medium text-slate-900 mt-0.5">{item.parentGroup || '-'}</div>
            </div>
            <div>
              <span className="text-slate-500">UOM / Klasifikasi</span>
              <div className="font-medium text-slate-900 mt-0.5">
                {item.uom} · {item.classification || '-'}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Rincian 14 Kolom Mutasi MTS2
            </h3>
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {movements.map((m) => (
                <div
                  key={m.label}
                  className={`px-3.5 py-2 flex items-center justify-between text-xs ${
                    m.highlight ? 'bg-slate-50 font-semibold text-slate-900' : 'text-slate-700'
                  }`}
                >
                  <span>{m.label}</span>
                  <span className="font-mono tabular-nums">{formatNumber(m.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
