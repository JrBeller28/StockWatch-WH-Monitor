import { useEffect, useState } from 'react';
import { Boxes, Download, Search } from 'lucide-react';
import {
  buildMasterProdukCsv,
  buildMmrCsv,
  formatNumber,
} from '../lib/formatters';
import type { MasterProdukItem, MmrItem } from '../lib/types';

interface MasterMmrViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
  mmrParamRange: string;
  mmrSummary: {
    totalRows: number;
    totalQuantity: number;
    uniquePoCount: number;
    uniqueMmrCount: number;
  };
  masterProdukSummary: {
    totalSkus: number;
    categoriesCount: number;
    inMts2Count: number;
    mts2UnregisteredCount: number;
  };
  generatedAt: string;
}

export function MasterMmrView({
  selectedArea,
  areas,
  onChangeArea,
  mmrParamRange,
  mmrSummary,
  masterProdukSummary,
  generatedAt,
}: MasterMmrViewProps) {
  const [subTab, setSubTab] = useState<'mmr' | 'master'>('mmr');
  const [search, setSearch] = useState('');

  // MMR state
  const [mmrItems, setMmrItems] = useState<MmrItem[]>([]);
  const [mmrTotal, setMmrTotal] = useState(0);
  const [mmrQty, setMmrQty] = useState(0);
  const [mmrLoading, setMmrLoading] = useState(true);

  // Master Produk state
  const [kategori, setKategori] = useState('ALL');
  const [stockPresence, setStockPresence] = useState('ALL');
  const [categories, setCategories] = useState<string[]>([]);
  const [masterItems, setMasterItems] = useState<MasterProdukItem[]>([]);
  const [masterTotal, setMasterTotal] = useState(0);
  const [masterLoading, setMasterLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (subTab === 'mmr') {
      setMmrLoading(true);
      const params = new URLSearchParams({
        area: selectedArea,
        search,
        limit: '300',
        _t: generatedAt,
      });

      fetch(`/api/mmr?${params.toString()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((json) => {
          if (!cancelled) {
            setMmrItems(json.items || []);
            setMmrTotal(json.total || 0);
            setMmrQty(json.totalQuantity || 0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setMmrItems([]);
            setMmrTotal(0);
          }
        })
        .finally(() => {
          if (!cancelled) setMmrLoading(false);
        });
    } else {
      setMasterLoading(true);
      const params = new URLSearchParams({
        kategori,
        stockPresence,
        search,
        limit: '350',
        _t: generatedAt,
      });

      fetch(`/api/master-produk?${params.toString()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((json) => {
          if (!cancelled) {
            setMasterItems(json.items || []);
            setMasterTotal(json.total || 0);
            setCategories(json.categories || []);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setMasterItems([]);
            setMasterTotal(0);
          }
        })
        .finally(() => {
          if (!cancelled) setMasterLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [subTab, selectedArea, search, kategori, stockPresence, generatedAt]);

  const handleDownload = () => {
    const csv =
      subTab === 'mmr' ? buildMmrCsv(mmrItems) : buildMasterProdukCsv(masterItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = subTab === 'mmr' ? 'mmr-idempiere.csv' : 'master-produk.csv';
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
            onClick={() => setSubTab('mmr')}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'mmr'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            MMR_iDempiere ({formatNumber(mmrSummary.totalRows)})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('master')}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'master'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Master_Produk ({formatNumber(masterProdukSummary.totalSkus)})
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={subTab === 'mmr' ? mmrItems.length === 0 : masterItems.length === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
      </div>

      {/* KPI Strip */}
      {subTab === 'mmr' ? (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">Dokumen MMR_iDempiere</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {formatNumber(mmrSummary.uniqueMmrCount)} MMR
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {formatNumber(mmrSummary.uniquePoCount)} PO · Periode {mmrParamRange}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">Total Quantity Diterima</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-blue-700">
              {formatNumber(mmrQty)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Dari {formatNumber(mmrTotal)} baris penerimaan
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">Normalisasi Tanggal</div>
            <div className="mt-1.5 text-sm font-medium text-slate-800">
              Serial Excel &amp; teks otomatis dikonversi
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Area diinfer otomatis dari kode Locator
            </div>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">Total SKU Master_Produk</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {formatNumber(masterProdukSummary.totalSkus)} SKU
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {formatNumber(masterProdukSummary.categoriesCount)} kategori produk
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">Aktif di Sheet MTS2</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-emerald-700">
              {formatNumber(masterProdukSummary.inMts2Count)} SKU
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Terdaftar di Master sekaligus muncul di MTS2
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">SKU MTS2 Belum Ada di Master</div>
            <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-amber-700">
              {formatNumber(masterProdukSummary.mts2UnregisteredCount)} SKU
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Gunakan filter Belum di Master_Produk pada tab MTS2
            </div>
          </div>
        </section>
      )}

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
                placeholder={
                  subTab === 'mmr'
                    ? 'Cari MMR No, PO No, Partner, Produk...'
                    : 'Cari Kode Produk, Nama Produk, Kategori...'
                }
                aria-label="Cari data"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {subTab === 'mmr' ? (
              <select
                aria-label="Filter Area MMR"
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
            ) : (
              <>
                <select
                  aria-label="Filter Kategori Master Produk"
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                >
                  <option value="ALL">Semua Kategori ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Keberadaan di MTS2"
                  value={stockPresence}
                  onChange={(e) => setStockPresence(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                >
                  <option value="ALL">Semua SKU Master</option>
                  <option value="IN_MTS2">Ada di MTS2</option>
                  <option value="NOT_IN_MTS2">Tidak Ada di MTS2</option>
                </select>
              </>
            )}
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            {subTab === 'mmr'
              ? `${formatNumber(mmrItems.length)} / ${formatNumber(mmrTotal)} baris`
              : `${formatNumber(masterItems.length)} / ${formatNumber(masterTotal)} SKU`}
          </span>
        </div>

        <div className="overflow-x-auto">
          {subTab === 'mmr' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Area</th>
                  <th className="px-3.5 py-3 font-semibold">Locator</th>
                  <th className="px-3.5 py-3 font-semibold">MMR No</th>
                  <th className="px-3.5 py-3 font-semibold">Tgl Move</th>
                  <th className="px-3.5 py-3 font-semibold">PO No</th>
                  <th className="px-3.5 py-3 font-semibold">Business Partner</th>
                  <th className="px-3.5 py-3 font-semibold">Product</th>
                  <th className="px-3.5 py-3 font-semibold">UOM</th>
                  <th className="px-3.5 py-3 font-semibold text-right">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mmrLoading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      Memuat data MMR_iDempiere...
                    </td>
                  </tr>
                ) : mmrItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                      <Boxes className="h-6 w-6 mx-auto text-slate-300 mb-2" aria-hidden="true" />
                      Tidak ada baris MMR untuk filter aktif.
                    </td>
                  </tr>
                ) : (
                  mmrItems.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {m.areaNormalized}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {m.locator}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-medium text-blue-700 whitespace-nowrap">
                        {m.mmrNo}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {m.movementDate}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {m.poNo || '-'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800 max-w-[180px] truncate">
                        {m.businessPartner}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800 max-w-[240px] truncate">
                        {m.product}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">{m.uom}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatNumber(m.quantity)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Kode Produk</th>
                  <th className="px-3.5 py-3 font-semibold">Nama Produk</th>
                  <th className="px-3.5 py-3 font-semibold">Satuan</th>
                  <th className="px-3.5 py-3 font-semibold">Kategori</th>
                  <th className="px-3.5 py-3 font-semibold">Status MTS2</th>
                  <th className="px-3.5 py-3 font-semibold text-right">RPH JKT</th>
                  <th className="px-3.5 py-3 font-semibold text-right">RPH SMG</th>
                  <th className="px-3.5 py-3 font-semibold text-right">RPH SBY</th>
                  <th className="px-3.5 py-3 font-semibold text-right">RPH MDN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {masterLoading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      Memuat Master_Produk...
                    </td>
                  </tr>
                ) : masterItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada SKU Master_Produk untuk filter aktif.
                    </td>
                  </tr>
                ) : (
                  masterItems.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono font-medium text-blue-700 whitespace-nowrap">
                        {m.kodeProduk}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-800 max-w-[260px] truncate">
                        {m.namaProduk}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">{m.satuan}</td>
                      <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap">{m.kategori}</td>
                      <td
                        className={`px-3.5 py-2.5 font-medium whitespace-nowrap ${
                          m.hasSystemStock ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {m.hasSystemStock ? 'Ada di MTS2' : 'Tidak di MTS2'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(m.rphJkt)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(m.rphSmg)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(m.rphSby)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(m.rphMdn)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
