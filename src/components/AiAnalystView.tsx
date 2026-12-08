import { useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Table2,
} from 'lucide-react';
import {
  formatNumber,
  formatSignedNumber,
  pokStatusLabel,
} from '../lib/formatters';
import type {
  AiAnalyzeResponse,
  AiResultDataset,
  PokAuditStatus,
} from '../lib/types';

interface AiAnalystViewProps {
  selectedArea: string;
  areas: string[];
  onChangeArea: (area: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  datasets?: AiResultDataset[];
  toolsUsed?: string[];
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadDatasetCsv(dataset: AiResultDataset) {
  if (dataset.rows.length === 0) return;
  const headers = Object.keys(dataset.rows[0]);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...dataset.rows.map((row) =>
      headers.map((h) => escapeCsvCell(row[h])).join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stockwatch-ai-${dataset.kind}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderInlineSegments(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-slate-700">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedAiText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listItems) return;
    const current = listItems;
    listItems = null;
    if (current.ordered) {
      blocks.push(
        <ol
          key={`${keyPrefix}-ol-${blocks.length}`}
          className="list-decimal pl-5 space-y-1 text-sm text-slate-700 leading-relaxed"
        >
          {current.items.map((item, idx) => (
            <li key={idx}>{renderInlineSegments(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`${keyPrefix}-ul-${blocks.length}`}
          className="list-disc pl-5 space-y-1 text-sm text-slate-700 leading-relaxed"
        >
          {current.items.map((item, idx) => (
            <li key={idx}>{renderInlineSegments(item)}</li>
          ))}
        </ul>
      );
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`blank-${idx}`);
      return;
    }

    const orderedMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(`ol-${idx}`);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[2]);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(`ul-${idx}`);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
      return;
    }

    flushList(`p-${idx}`);

    const headingMatch = line.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <h4 key={`h-${idx}`} className="text-sm font-semibold text-slate-900 pt-1">
          {renderInlineSegments(headingMatch[1])}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-sm text-slate-700 leading-relaxed">
        {renderInlineSegments(line)}
      </p>
    );
  });

  flushList('end');
  return <div className="space-y-2">{blocks}</div>;
}

function DatasetTableCard({ dataset }: { dataset: AiResultDataset }) {
  return (
    <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Table2 className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>{dataset.title}</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{dataset.subtitle}</p>
        </div>
        {dataset.rows.length > 0 && (
          <button
            type="button"
            onClick={() => downloadDatasetCsv(dataset)}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>Unduh CSV</span>
          </button>
        )}
      </div>

      {dataset.rows.length === 0 ? (
        <div className="p-4 text-xs text-slate-500 text-center">
          Tidak ada baris data yang cocok untuk filter tersebut.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[380px]">
          {dataset.kind === 'area_overview' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Area</th>
                  <th className="px-3 py-2 font-semibold text-right">Baris MTS2</th>
                  <th className="px-3 py-2 font-semibold text-right">Saldo MTS2</th>
                  <th className="px-3 py-2 font-semibold text-right">POK Gantung</th>
                  <th className="px-3 py-2 font-semibold text-right">POK Tanpa Dok</th>
                  <th className="px-3 py-2 font-semibold text-right">IM_IP</th>
                  <th className="px-3 py-2 font-semibold text-right">Tarikan</th>
                  <th className="px-3 py-2 font-semibold text-right">CO (Pending POD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                      {String(r.area ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.mts2SkuCount ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.mts2TotalQty ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700">
                      {formatNumber(Number(r.pokHangingCount ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-red-700">
                      {formatNumber(Number(r.pokNoDocCount ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.imIpCount ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.tarikanDocsCount ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.coRowsCount ?? 0))} ({formatNumber(Number(r.coPendingPodCount ?? 0))})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset.kind === 'mts2' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Area</th>
                  <th className="px-3 py-2 font-semibold">WH Type</th>
                  <th className="px-3 py-2 font-semibold">Locator</th>
                  <th className="px-3 py-2 font-semibold">Search Key</th>
                  <th className="px-3 py-2 font-semibold">Nama</th>
                  <th className="px-3 py-2 font-semibold text-right">Start</th>
                  <th className="px-3 py-2 font-semibold text-right">Prod+</th>
                  <th className="px-3 py-2 font-semibold text-right">Last Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {String(r.area ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                      {String(r.whType ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {String(r.locator ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-blue-700 font-medium whitespace-nowrap">
                      {String(r.searchKey ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-slate-800 max-w-[200px] truncate">
                      {String(r.name ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.startQty ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">
                      {formatNumber(Number(r.prodPlus ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                      {formatNumber(Number(r.lastQty ?? 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset.kind === 'pok' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Cabang</th>
                  <th className="px-3 py-2 font-semibold">Locator</th>
                  <th className="px-3 py-2 font-semibold">Search Key</th>
                  <th className="px-3 py-2 font-semibold">Nama</th>
                  <th className="px-3 py-2 font-semibold text-right">Last Qty</th>
                  <th className="px-3 py-2 font-semibold text-right">Selisih</th>
                  <th className="px-3 py-2 font-semibold">No. Dokumen</th>
                  <th className="px-3 py-2 font-semibold">Route IM_IP</th>
                  <th className="px-3 py-2 font-semibold text-right">Umur</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {String(r.cabang ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {String(r.locator ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-blue-700 whitespace-nowrap">
                      {String(r.searchKey ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-slate-800 max-w-[180px] truncate">
                      {String(r.name ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.lastQty ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-red-700">
                      {formatSignedNumber(Number(r.selisih ?? 0))}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {String(r.docNo || '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-blue-700 whitespace-nowrap">
                      {String(r.linkedImIpRouteNo || '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {r.agingDays !== null && r.agingDays !== undefined
                        ? `${r.agingDays} hr`
                        : '-'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                      {pokStatusLabel((r.auditStatus as PokAuditStatus) ?? 'clear')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset.kind === 'inventory_move' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Jenis</th>
                  <th className="px-3 py-2 font-semibold">Doc No</th>
                  <th className="px-3 py-2 font-semibold">Dari → Tujuan</th>
                  <th className="px-3 py-2 font-semibold">Kode SKU</th>
                  <th className="px-3 py-2 font-semibold">Produk</th>
                  <th className="px-3 py-2 font-semibold text-right">Qty</th>
                  <th className="px-3 py-2 font-semibold">Route / Driver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {r.kind === 'pengepokan' ? 'IM_IP' : 'IM'}
                    </td>
                    <td className="px-3 py-2 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {String(r.docNo ?? '-')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {String(r.branchFrom ?? '-')} → {String(r.branchTo ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-blue-700 whitespace-nowrap">
                      {String(r.productValue ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-slate-800 max-w-[180px] truncate">
                      {String(r.productName ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                      {formatNumber(Number(r.movementQty ?? 0))}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {String(r.routeNo ?? '-')} · {String(r.routeDriver ?? '-')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset.kind === 'outstanding' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Sumber</th>
                  <th className="px-3 py-2 font-semibold">Area</th>
                  <th className="px-3 py-2 font-semibold">Menu</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">No. Dokumen</th>
                  <th className="px-3 py-2 font-semibold">Tanggal</th>
                  <th className="px-3 py-2 font-semibold">Created By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono uppercase text-slate-600 whitespace-nowrap">
                      {String(r.source ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {String(r.area ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {String(r.menu ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-amber-700 font-medium whitespace-nowrap">
                      {String(r.status ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-900 whitespace-nowrap">
                      {String(r.docNo ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {String(r.docDate ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {String(r.createdBy ?? '-')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset.kind === 'co' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold">Area</th>
                  <th className="px-3 py-2 font-semibold">Sales Order</th>
                  <th className="px-3 py-2 font-semibold">Surat Jalan</th>
                  <th className="px-3 py-2 font-semibold">Business Partner</th>
                  <th className="px-3 py-2 font-semibold">Nama</th>
                  <th className="px-3 py-2 font-semibold text-right">Vol</th>
                  <th className="px-3 py-2 font-semibold">POD / E-POD</th>
                  <th className="px-3 py-2 font-semibold">Faktur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {String(r.areaNormalized ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {String(r.salesOrder ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono text-blue-700 whitespace-nowrap">
                      {String(r.suratJalan ?? '-')}
                    </td>
                    <td className="px-3 py-2 max-w-[160px] truncate">
                      {String(r.businessPartner ?? '-')}
                    </td>
                    <td className="px-3 py-2 max-w-[160px] truncate">
                      {String(r.nama ?? '-')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(Number(r.totalVolume ?? 0))}
                    </td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {String(r.pod ?? '-')} / {String(r.ePod ?? '-')}
                    </td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {String(r.faktur ?? '-')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(dataset.kind === 'pok_ledger' ||
            dataset.kind === 'mmr' ||
            dataset.kind === 'master_produk') && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  {Object.keys(dataset.rows[0])
                    .slice(0, 8)
                    .map((col) => (
                      <th key={col} className="px-3 py-2 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {Object.keys(dataset.rows[0])
                      .slice(0, 8)
                      .map((col) => (
                        <td key={col} className="px-3 py-2 whitespace-nowrap text-slate-700">
                          {String(r[col] ?? '-')}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export function AiAnalystView({
  selectedArea,
  areas,
  onChangeArea,
}: AiAnalystViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickPrompts = [
    'Buat ringkasan perbandingan performa seluruh area dari MTS2, POK, IM_IP, dan CO',
    'Audit stok Update MTS POK yang tanpa dokumen MM atau berumur > 14 hari beserta link Route IM_IP',
    'Tampilkan SKU pada sheet MTS2 yang belum terdaftar di Master_Produk',
    selectedArea === 'ALL'
      ? 'Tampilkan Surat Jalan pada sheet CO yang belum POD lengkap beserta dokumen OUT1 terbanyak'
      : `Analisis stok MTS2, POK menggantung, IM_IP, dan status Surat Jalan CO khusus area ${selectedArea}`,
  ];

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          area: selectedArea,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || `Gagal memproses analisis (HTTP ${res.status})`);
      }

      const data = body as AiAnalyzeResponse;
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.answer,
        datasets: data.datasets,
        toolsUsed: data.toolsUsed,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError((err as Error).message || 'Terjadi kesalahan saat menghubungi Analis AI.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Asisten Analis AI Lintas Sheet Workbook
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-3xl leading-relaxed">
              Tanyakan analisis atau minta tarik data dari seluruh sheet workbook (MTS2, Data, Update MTS POK, IM_IP, IM, Tarikan, OUT1, CO, MMR_iDempiere, Master_Produk).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Filter Area Analis AI"
              value={selectedArea}
              onChange={(e) => onChangeArea(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 whitespace-nowrap"
            >
              <option value="ALL">Semua Area ({areas.length})</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Prompts */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Contoh Analisis Cepat
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(prompt)}
                className="text-left rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-900 transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <div className="font-semibold">Analisis AI tidak dapat dijalankan</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {messages.length > 0 && (
        <section className="space-y-4">
          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-2xl rounded-lg bg-slate-900 text-white px-4 py-2.5 text-sm">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-800">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hasil Analisis StockWatch AI</span>
                  </div>
                  {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <span className="text-[11px] font-mono text-slate-400">
                      Sumber: {msg.toolsUsed.join(', ')}
                    </span>
                  )}
                </div>

                <FormattedAiText text={msg.text} />

                {msg.datasets && msg.datasets.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {msg.datasets.map((ds) => (
                      <DatasetTableCard key={ds.id} dataset={ds} />
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {loading && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center gap-2.5 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
              <span>Sedang menarik dan mengolah data sheet workbook...</span>
            </div>
          )}
        </section>
      )}

      {messages.length === 0 && loading && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-2.5 text-xs text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
          <span>Sedang menarik dan mengolah data sheet workbook...</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Tanyakan analisis lintas sheet (misal: cek IM_IP tujuan Surabaya atau CO belum POD)..."
          aria-label="Pertanyaan untuk Analis AI"
          className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Analisis</span>
        </button>
      </form>
    </div>
  );
}
