import {
  areaMatchesFilter,
  inferAreaFromLocator,
  normalizeAreaName,
} from './sheetConfig';
import type {
  AreaOverviewRow,
  CoItem,
  CoSummary,
  InventoryMoveItem,
  InventoryMoveKind,
  InventoryMoveSummary,
  MasterProdukItem,
  MmrItem,
  Mts2Item,
  OutstandingDoc,
  OutstandingSource,
  OutstandingSummary,
  OverviewInsight,
  PokAgingBuckets,
  PokAnalysisSummary,
  PokAuditStatus,
  PokBranchBreakdown,
  PokItem,
  PokLedgerItem,
} from './types';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  mei: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  agu: 7,
  ags: 7,
  sep: 8,
  oct: 9,
  okt: 9,
  nov: 10,
  dec: 11,
  des: 11,
};

/**
 * Converts Excel serial numbers (e.g., 46359 -> "2026-12-03") or text dates into readable ISO date strings when serial.
 */
export function normalizeSheetDate(raw: string | undefined | null): string {
  const s = (raw ?? '').trim();
  if (!s || s === '-') return '';
  if (/^\d{5}$/.test(s)) {
    const serial = Number(s);
    if (serial >= 30000 && serial <= 80000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + serial * 86400_000);
      return dt.toISOString().slice(0, 10);
    }
  }
  return s.replace(/\s+00:00:00$/, '');
}

export function parseFlexibleDateMs(
  raw: string | undefined | null,
  preferMdy = false
): number {
  if (!raw) return -1;
  const s = normalizeSheetDate(raw);
  if (!s || s === '-' || s.toLowerCase() === 'tidak ditemukan') return -1;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (iso) {
    const dt = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(dt) ? -1 : dt;
  }

  const dmyText = /^(\d{1,2})[-\s/]([A-Za-z]{3,})[-\s/](\d{2,4})$/.exec(s);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const mon = MONTH_MAP[dmyText[2].slice(0, 3).toLowerCase()];
    let year = Number(dmyText[3]);
    if (year < 100) year += 2000;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return Date.UTC(year, mon, day);
    }
  }

  const num = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(s);
  if (num) {
    const p1 = Number(num[1]);
    const p2 = Number(num[2]);
    let year = Number(num[3]);
    if (year < 100) year += 2000;

    if (p2 > 12 && p1 >= 1 && p1 <= 12 && p2 <= 31) {
      return Date.UTC(year, p1 - 1, p2);
    }
    if (p1 > 12 && p2 >= 1 && p2 <= 12 && p1 <= 31) {
      return Date.UTC(year, p2 - 1, p1);
    }
    if (p1 >= 1 && p1 <= 12 && p2 >= 1 && p2 <= 12) {
      const dmyMs = Date.UTC(year, p2 - 1, p1);
      const mdyMs = Date.UTC(year, p1 - 1, p2);
      if (preferMdy) return mdyMs;
      const nowPlusBuffer = Date.now() + 2 * 86400_000;
      if (dmyMs > nowPlusBuffer && mdyMs <= nowPlusBuffer) return mdyMs;
      return dmyMs;
    }
  }

  const fallback = Date.parse(s);
  return Number.isNaN(fallback) ? -1 : fallback;
}

export function parseSmartNumber(raw: string | undefined | null): number {
  if (!raw) return 0;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned || cleaned === '-' || cleaned.startsWith('#')) return 0;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');
  let normalized = cleaned;

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    const parts = cleaned.split(',');
    const lastPart = parts[parts.length - 1];
    if (parts.length > 2 || lastPart.length === 3) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const len = text.length;
  for (let i = 0; i < len; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (i + 1 < len && text[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function extractPubHtmlTabs(html: string): Record<string, string> {
  const tabs: Record<string, string> = {};
  const regex = /items\.push\(\{name:\s*"([^"]+)"[^}]*gid:\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    tabs[match[1].trim()] = match[2].trim();
  }
  return tabs;
}

function extractPulledAtFromRow(row: string[]): string {
  for (const cell of row) {
    const trimmed = (cell ?? '').trim();
    if (trimmed.toLowerCase().includes('terakhir ditarik:')) {
      return trimmed.replace(/terakhir ditarik:\s*/i, '').trim();
    }
  }
  return '';
}

export function parseBotInfoCsv(csvText: string): {
  lastUpdated: string;
  totalRows: number;
  totalCols: number;
  sourceLabel: string;
} {
  const rows = parseCsv(csvText);
  let lastUpdated = '';
  let totalRows = 0;
  let totalCols = 0;
  let sourceLabel = '';

  for (const row of rows) {
    const key = (row[0] ?? '').trim().toLowerCase();
    const val = (row[1] ?? '').trim();
    if (key.includes('last updated')) lastUpdated = val;
    else if (key.includes('total rows')) totalRows = parseSmartNumber(val);
    else if (key.includes('total cols')) totalCols = parseSmartNumber(val);
    else if (key.includes('source')) sourceLabel = val;
  }

  return { lastUpdated, totalRows, totalCols, sourceLabel };
}

/**
 * Parses tab `MTS2` (24 columns):
 * R1: Periode :, ...
 * R2 header: WH Group(0), WH Type(1), .(2 / Terakhir Ditarik), Area(3), Locator(4), Parent Group(5),
 * Classification(6), Search Key(7), Name(8), UOM(9), Start Qty(10), MR External(11), MR Internal(12),
 * CR+(13), MatTO+(14), Prod+(15), Ship Ext-(16), Ship Int-(17), VendRet-(18), MatFrom-(19),
 * P-(20), Adj+(21), Internal Use(22), Last Qty(23)
 */
export function parseMts2Csv(csvText: string): {
  period: string;
  pulledAt: string;
  items: Mts2Item[];
} {
  const rows = parseCsv(csvText);
  let period = '';
  let pulledAt = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    const col0 = (row[0] ?? '').trim().toLowerCase();
    const col3 = (row[3] ?? '').trim().toLowerCase();
    const col7 = (row[7] ?? '').trim().toLowerCase();

    if (col0.startsWith('periode')) {
      period = (row[1] ?? '').trim();
    }
    const foundPulled = extractPulledAtFromRow(row);
    if (foundPulled) pulledAt = foundPulled;

    if (col0 === 'wh group' && col3 === 'area' && col7 === 'search key') {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 2;

  const items: Mts2Item[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 10) continue;
    const whGroup = (r[0] ?? '').trim();
    if (!whGroup || whGroup.toLowerCase().includes('grand total')) continue;

    const searchKey = (r[7] ?? '').trim();
    const locator = (r[4] ?? '').trim();
    if (!searchKey || !locator) continue;

    items.push({
      id: `${i}-${locator}-${searchKey}`,
      whGroup,
      whType: (r[1] ?? '').trim(),
      area: normalizeAreaName(r[3]),
      locator,
      parentGroup: (r[5] ?? '').trim(),
      classification: (r[6] ?? '').trim(),
      searchKey,
      name: (r[8] ?? '').trim(),
      uom: (r[9] ?? '').trim(),
      startQty: round2(parseSmartNumber(r[10])),
      mrExternal: round2(parseSmartNumber(r[11])),
      mrInternal: round2(parseSmartNumber(r[12])),
      crPlus: round2(parseSmartNumber(r[13])),
      matToPlus: round2(parseSmartNumber(r[14])),
      prodPlus: round2(parseSmartNumber(r[15])),
      shipExtMinus: round2(parseSmartNumber(r[16])),
      shipIntMinus: round2(parseSmartNumber(r[17])),
      vendRetMinus: round2(parseSmartNumber(r[18])),
      matFromMinus: round2(parseSmartNumber(r[19])),
      pMinus: round2(parseSmartNumber(r[20])),
      adjPlus: round2(parseSmartNumber(r[21])),
      internalUse: round2(parseSmartNumber(r[22])),
      lastQty: round2(parseSmartNumber(r[23])),
    });
  }

  return { period, pulledAt, items };
}

/**
 * Parses tab `Data` (sparse columns Material Transaction Summary):
 * R2: Date : ..., Terakhir Ditarik: ...
 * R3 header: col[0]=Locator, col[2]=Search Key, col[5]=Name, col[7]=UOM,
 * col[9]=Start Qty, col[10]=MR, col[11]=CR+, col[12]=MatTO+, col[13]=Prod +,
 * col[14]=Ship -, col[15]=VendRet -, col[16]=MatFrom -, col[17]=P-, col[18]=Adj+, col[19]=Last Qty
 */
export function parsePokDataLedgerCsv(csvText: string): {
  ledgerDate: string;
  pulledAt: string;
  items: PokLedgerItem[];
} {
  const rows = parseCsv(csvText);
  let ledgerDate = '';
  let pulledAt = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    const rowText = row.map((c) => (c ?? '').trim()).join(' ');
    const dateMatch = /Date\s*:\s*([0-9:-]+(?:\s+[0-9:]+)?)/i.exec(rowText);
    if (dateMatch && !ledgerDate) {
      ledgerDate = dateMatch[1].trim();
    }
    const foundPulled = extractPulledAtFromRow(row);
    if (foundPulled) pulledAt = foundPulled;

    if (
      (row[0] ?? '').trim().toLowerCase() === 'locator' &&
      (row[2] ?? '').trim().toLowerCase() === 'search key'
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 3;

  const items: PokLedgerItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 10) continue;
    const locator = (r[0] ?? '').trim();
    if (!locator) continue;
    const lowerLoc = locator.toLowerCase();
    if (lowerLoc === 'sub total' || lowerLoc === 'grand total') continue;

    const searchKey = (r[2] ?? '').trim();
    if (!searchKey) continue;

    items.push({
      id: `ledger-${i}-${locator}-${searchKey}`,
      cabang: inferAreaFromLocator(locator),
      locator,
      searchKey,
      name: (r[5] ?? '').trim(),
      uom: (r[7] ?? '').trim(),
      startQty: round2(parseSmartNumber(r[9])),
      mr: round2(parseSmartNumber(r[10])),
      crPlus: round2(parseSmartNumber(r[11])),
      matToPlus: round2(parseSmartNumber(r[12])),
      prodPlus: round2(parseSmartNumber(r[13])),
      shipMinus: round2(parseSmartNumber(r[14])),
      vendRetMinus: round2(parseSmartNumber(r[15])),
      matFromMinus: round2(parseSmartNumber(r[16])),
      pMinus: round2(parseSmartNumber(r[17])),
      adjPlus: round2(parseSmartNumber(r[18])),
      lastQty: round2(parseSmartNumber(r[19])),
    });
  }

  return { ledgerDate, pulledAt, items };
}

export function parsePokCsv(csvText: string, referenceDateMs = Date.now()): PokItem[] {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];

  let headerIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const c0 = (rows[i][0] ?? '').trim().toLowerCase();
    const c1 = (rows[i][1] ?? '').trim().toLowerCase();
    if (c0 === 'locator' && c1 === 'search key') {
      headerIdx = i;
      break;
    }
  }

  const items: PokItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 15) continue;

    const locator = (r[0] ?? '').trim();
    if (!locator || locator.toLowerCase() === 'sub total' || locator.toLowerCase() === 'grand total') {
      continue;
    }

    const searchKey = (r[1] ?? '').trim();
    if (!searchKey) continue;

    const lastQty = round2(parseSmartNumber(r[14]));
    const moveQty = round2(parseSmartNumber(r[15]));
    const selisihRaw = (r[16] ?? '').trim();
    const selisih = selisihRaw ? round2(parseSmartNumber(selisihRaw)) : round2(lastQty - moveQty);
    const docNo = (r[17] ?? '').trim();
    const cabang = normalizeAreaName(r[18]) || inferAreaFromLocator(locator);
    const movementDate = normalizeSheetDate(r[19]);

    const docLower = docNo.toLowerCase();
    const hasValidDoc = Boolean(docNo && docLower !== 'tidak ditemukan' && docNo !== '-');

    const parsedMs = parseFlexibleDateMs(movementDate);
    let agingDays: number | null = null;
    if (parsedMs >= 0) {
      agingDays = Math.max(0, Math.round((referenceDateMs - parsedMs) / 86400_000));
    }

    let auditStatus: PokAuditStatus;
    if (Math.abs(lastQty) < 0.01 && Math.abs(moveQty) < 0.01) {
      auditStatus = 'clear';
    } else if (!hasValidDoc) {
      auditStatus = 'tanpa_dokumen';
    } else if (Math.abs(selisih) >= 0.01) {
      auditStatus = 'selisih_parsial';
    } else {
      auditStatus = 'siap_terima';
    }

    items.push({
      id: `${i}-${locator}-${searchKey}`,
      cabang,
      locator,
      searchKey,
      name: (r[2] ?? '').trim(),
      uom: (r[3] ?? '').trim(),
      startQty: round2(parseSmartNumber(r[4])),
      mr: round2(parseSmartNumber(r[5])),
      crPlus: round2(parseSmartNumber(r[6])),
      matToPlus: round2(parseSmartNumber(r[7])),
      prodPlus: round2(parseSmartNumber(r[8])),
      shipMinus: round2(parseSmartNumber(r[9])),
      vendRetMinus: round2(parseSmartNumber(r[10])),
      matFromMinus: round2(parseSmartNumber(r[11])),
      pMinus: round2(parseSmartNumber(r[12])),
      adjPlus: round2(parseSmartNumber(r[13])),
      lastQty,
      moveQty,
      selisih,
      docNo,
      movementDate,
      agingDays,
      auditStatus,
    });
  }

  return items;
}

/**
 * Annotates POK items with matching Route/Vehicle/Driver info from `IM_IP` using Document No.
 */
export function linkPokWithImIp(pokItems: PokItem[], imIpItems: InventoryMoveItem[]): PokItem[] {
  if (imIpItems.length === 0) return pokItems;

  const byDocNo = new Map<string, InventoryMoveItem>();
  for (const im of imIpItems) {
    if (im.docNo) {
      byDocNo.set(im.docNo.trim().toUpperCase(), im);
    }
  }

  return pokItems.map((pok) => {
    if (!pok.docNo || pok.docNo.toLowerCase() === 'tidak ditemukan') return pok;
    const match = byDocNo.get(pok.docNo.trim().toUpperCase());
    if (!match) return pok;
    return {
      ...pok,
      linkedImIpRouteNo: match.routeNo !== '-' ? match.routeNo : '',
      linkedImIpDriver: match.routeDriver !== '-' ? match.routeDriver : '',
      linkedImIpVehicle: match.routeVehicle !== '-' ? match.routeVehicle : '',
      linkedImIpRouteStatus: match.routeStatus !== '-' ? match.routeStatus : '',
    };
  });
}

export function analyzePokData(items: PokItem[]): PokAnalysisSummary {
  const byBranchMap = new Map<string, PokBranchBreakdown>();
  const aging: PokAgingBuckets = {
    lt7Days: 0,
    d7To14: 0,
    d15To30: 0,
    gt30Days: 0,
    unknownDate: 0,
  };

  let hangingSkuCount = 0;
  let totalHangingQty = 0;
  let totalMoveQty = 0;
  let totalAbsSelisih = 0;
  let noDocCount = 0;
  let partialMismatchCount = 0;
  let readyToReceiveCount = 0;
  let clearCount = 0;
  let linkedToImIpCount = 0;

  for (const item of items) {
    const cabang = item.cabang || 'Lainnya';
    let branchStats = byBranchMap.get(cabang);
    if (!branchStats) {
      branchStats = {
        cabang,
        totalRows: 0,
        hangingRows: 0,
        noDocRows: 0,
        partialMismatchRows: 0,
        readyToReceiveRows: 0,
        totalLastQty: 0,
        totalMoveQty: 0,
        totalAbsSelisih: 0,
      };
      byBranchMap.set(cabang, branchStats);
    }

    branchStats.totalRows += 1;
    branchStats.totalLastQty = round2(branchStats.totalLastQty + item.lastQty);
    branchStats.totalMoveQty = round2(branchStats.totalMoveQty + item.moveQty);
    branchStats.totalAbsSelisih = round2(branchStats.totalAbsSelisih + Math.abs(item.selisih));

    if (item.linkedImIpRouteNo || item.linkedImIpDriver) {
      linkedToImIpCount += 1;
    }

    if (item.auditStatus === 'clear') {
      clearCount += 1;
    } else {
      hangingSkuCount += 1;
      branchStats.hangingRows += 1;
      totalHangingQty = round2(totalHangingQty + item.lastQty);
      totalMoveQty = round2(totalMoveQty + item.moveQty);
      totalAbsSelisih = round2(totalAbsSelisih + Math.abs(item.selisih));

      if (item.auditStatus === 'tanpa_dokumen') {
        noDocCount += 1;
        branchStats.noDocRows += 1;
      } else if (item.auditStatus === 'selisih_parsial') {
        partialMismatchCount += 1;
        branchStats.partialMismatchRows += 1;
      } else {
        readyToReceiveCount += 1;
        branchStats.readyToReceiveRows += 1;
      }

      if (item.agingDays === null) aging.unknownDate += 1;
      else if (item.agingDays <= 7) aging.lt7Days += 1;
      else if (item.agingDays <= 14) aging.d7To14 += 1;
      else if (item.agingDays <= 30) aging.d15To30 += 1;
      else aging.gt30Days += 1;
    }
  }

  const byBranch = Array.from(byBranchMap.values()).sort(
    (a, b) => b.totalLastQty - a.totalLastQty || b.hangingRows - a.hangingRows
  );

  return {
    totalRows: items.length,
    hangingSkuCount,
    totalHangingQty,
    totalMoveQty,
    totalAbsSelisih,
    noDocCount,
    partialMismatchCount,
    readyToReceiveCount,
    clearCount,
    linkedToImIpCount,
    byBranch,
    aging,
  };
}

/**
 * Parses both `IM_IP` and `IM` tabs (25 columns, R3 header):
 * Organization(0), Branch From(1), Locator From(2), Branch To(3), Locator To(4),
 * Movement Date(5), Document No.(6), Document Type(7), Document Status(8),
 * Product Category(9), Product Parent Group(10), Product Value(11), Product Name(12),
 * UoM(13), Volume(M3)(14), Weight(Kg)(15), Movement Qty(16), Total Volume(17),
 * Total Weight(18), Route No(19), Route Date(20), Route Vehicle(21), Route Car Type(22),
 * Route Driver(23), Route Status(24)
 */
export function parseInventoryMoveCsv(
  csvText: string,
  kind: InventoryMoveKind
): { pulledAt: string; items: InventoryMoveItem[] } {
  const rows = parseCsv(csvText);
  let pulledAt = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    const foundPulled = extractPulledAtFromRow(row);
    if (foundPulled) pulledAt = foundPulled;

    if (
      (row[0] ?? '').trim().toLowerCase() === 'organization' &&
      (row[6] ?? '').trim().toLowerCase().includes('document no')
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 3;

  const items: InventoryMoveItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 17) continue;
    const docNo = (r[6] ?? '').trim();
    const productValue = (r[11] ?? '').trim();
    if (!docNo || docNo === '#REF!' || !productValue) continue;

    items.push({
      id: `${kind}-${i}-${docNo}-${productValue}`,
      kind,
      organization: (r[0] ?? '').trim(),
      branchFrom: normalizeAreaName(r[1]),
      locatorFrom: (r[2] ?? '').trim(),
      branchTo: normalizeAreaName(r[3]),
      locatorTo: (r[4] ?? '').trim(),
      movementDate: normalizeSheetDate(r[5]),
      docNo,
      docType: (r[7] ?? '').trim(),
      docStatus: (r[8] ?? '').trim(),
      productCategory: (r[9] ?? '').trim(),
      productParentGroup: (r[10] ?? '').trim(),
      productValue,
      productName: (r[12] ?? '').trim(),
      uom: (r[13] ?? '').trim(),
      volumeM3: round2(parseSmartNumber(r[14])),
      weightKg: round2(parseSmartNumber(r[15])),
      movementQty: round2(parseSmartNumber(r[16])),
      totalVolumeM3: round2(parseSmartNumber(r[17])),
      totalWeightKg: round2(parseSmartNumber(r[18])),
      routeNo: (r[19] ?? '').trim() || '-',
      routeDate: normalizeSheetDate(r[20]) || '-',
      routeVehicle: (r[21] ?? '').trim() || '-',
      routeCarType: (r[22] ?? '').trim() || '-',
      routeDriver: (r[23] ?? '').trim() || '-',
      routeStatus: (r[24] ?? '').trim() || '-',
    });
  }

  return { pulledAt, items };
}

export function summarizeInventoryMove(items: InventoryMoveItem[]): InventoryMoveSummary {
  const docSet = new Set<string>();
  const routeSet = new Set<string>();
  const branchMap = new Map<string, { branch: string; count: number; totalQty: number; totalWeightKg: number }>();
  const routeStatusMap = new Map<string, number>();

  let totalQty = 0;
  let totalWeightKg = 0;
  let totalVolumeM3 = 0;

  for (const item of items) {
    docSet.add(item.docNo);
    if (item.routeNo && item.routeNo !== '-') routeSet.add(item.routeNo);
    totalQty = round2(totalQty + item.movementQty);
    totalWeightKg = round2(totalWeightKg + item.totalWeightKg);
    totalVolumeM3 = round2(totalVolumeM3 + item.totalVolumeM3);

    const branchKey = item.branchTo || 'Lainnya';
    const b = branchMap.get(branchKey) ?? {
      branch: branchKey,
      count: 0,
      totalQty: 0,
      totalWeightKg: 0,
    };
    b.count += 1;
    b.totalQty = round2(b.totalQty + item.movementQty);
    b.totalWeightKg = round2(b.totalWeightKg + item.totalWeightKg);
    branchMap.set(branchKey, b);

    const rsKey = item.routeStatus && item.routeStatus !== '-' ? item.routeStatus : 'Tanpa Route';
    routeStatusMap.set(rsKey, (routeStatusMap.get(rsKey) ?? 0) + 1);
  }

  return {
    totalLines: items.length,
    uniqueDocs: docSet.size,
    uniqueRoutes: routeSet.size,
    totalQty,
    totalWeightKg,
    totalVolumeM3,
    byBranchTo: Array.from(branchMap.values()).sort((a, b) => b.totalQty - a.totalQty),
    byRouteStatus: Array.from(routeStatusMap.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
  };
}

/**
 * Parses `Tarikan` (6 cols with Area) and `OUT1` (5 cols without Area), skipping trailing `#REF!` rows.
 */
export function parseOutstandingCsv(
  csvText: string,
  source: OutstandingSource
): { pulledAt: string; docs: OutstandingDoc[] } {
  const rows = parseCsv(csvText);
  let pulledAt = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 8); i++) {
    const row = rows[i];
    const foundPulled = extractPulledAtFromRow(row);
    if (foundPulled && !pulledAt) pulledAt = foundPulled;

    if (
      headerIdx < 0 &&
      (row[0] ?? '').trim().toLowerCase() === 'menu' &&
      (row[3] ?? '').trim().toLowerCase().includes('document')
    ) {
      headerIdx = i;
    }
  }

  if (headerIdx < 0) headerIdx = 1;

  const docs: OutstandingDoc[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 5) continue;
    const menu = (r[0] ?? '').trim();
    const docNo = (r[3] ?? '').trim();
    if (!menu || !docNo || menu === '#REF!' || docNo === '#REF!') continue;

    const rawArea = source === 'tarikan' ? (r[5] ?? '').trim() : '';
    const area =
      rawArea && rawArea !== '#REF!' ? normalizeAreaName(rawArea) : '-';

    docs.push({
      id: `${source}-${i}-${docNo}`,
      source,
      menu,
      status: (r[1] ?? '').trim(),
      createdBy: (r[2] ?? '').trim(),
      docNo,
      docDate: normalizeSheetDate(r[4]),
      area,
    });
  }

  return { pulledAt, docs };
}

export function buildOutstandingSummary(docs: OutstandingDoc[]): OutstandingSummary {
  const byStatusMap = new Map<string, number>();
  const byMenuMap = new Map<string, number>();
  const byAreaMap = new Map<string, number>();

  for (const d of docs) {
    byStatusMap.set(d.status || '-', (byStatusMap.get(d.status || '-') ?? 0) + 1);
    byMenuMap.set(d.menu || '-', (byMenuMap.get(d.menu || '-') ?? 0) + 1);
    byAreaMap.set(d.area || 'Lainnya', (byAreaMap.get(d.area || 'Lainnya') ?? 0) + 1);
  }

  const toSorted = <K extends string>(m: Map<string, number>, keyName: K) =>
    Array.from(m.entries())
      .map(([k, count]) => ({ [keyName]: k, count }) as Record<K, string> & { count: number })
      .sort((a, b) => b.count - a.count);

  return {
    total: docs.length,
    byStatus: toSorted(byStatusMap, 'status'),
    byMenu: toSorted(byMenuMap, 'menu'),
    byArea: toSorted(byAreaMap, 'area'),
  };
}

/**
 * Parses `CO` (Monitor Status SJ, 26 cols, R4 header):
 * Area(0), Marketing Group(1), Locator(2), Tanggal SO(3), Promised Date(4), Sales Order(5),
 * Business Partner(6), No Po(7), Tanggal SJ(8), Surat Jalan(9), PIC(10), Category(11), Type(12),
 * Kode Barang(13), Nama(14), Volume(15), SJ Draft(16), SJ InProgress(17), Route Draft(18),
 * Route Complete(19), SJ Complete(20), E-POD(21), POD(22), Total Volume(23), Faktur(24), Shipment Location(25)
 */
export function parseCoCsv(csvText: string): { dateRange: string; items: CoItem[] } {
  const rows = parseCsv(csvText);
  let fromDate = '';
  let toDate = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const row = rows[i];
    const joined = row.map((c) => (c ?? '').trim()).join(' ');
    const fromM = /Dari Tanggal SJ\s*:\s*([^\s,]+)/i.exec(joined);
    if (fromM) fromDate = fromM[1];
    const toM = /Sampai Tanggal SJ\s*:\s*([^\s,]+)/i.exec(joined);
    if (toM) toDate = toM[1];

    if (
      (row[0] ?? '').trim().toLowerCase() === 'area' &&
      (row[5] ?? '').trim().toLowerCase() === 'sales order'
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 4;

  const isMarked = (val: string | undefined) => {
    const s = (val ?? '').trim().toLowerCase();
    if (!s) return false;
    return !['-', '0', 'n', 'no', 'false', 'tidak', 'null'].includes(s);
  };

  const items: CoItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 16) continue;
    const area = (r[0] ?? '').trim();
    const salesOrder = (r[5] ?? '').trim();
    if (!area || !salesOrder) continue;

    const sjDraft = (r[16] ?? '').trim();
    const sjInProgress = (r[17] ?? '').trim();
    const routeDraft = (r[18] ?? '').trim();
    const routeComplete = (r[19] ?? '').trim();
    const sjComplete = (r[20] ?? '').trim();
    const ePod = (r[21] ?? '').trim();
    const pod = (r[22] ?? '').trim();
    const faktur = (r[24] ?? '').trim();

    items.push({
      id: `co-${i}-${salesOrder}-${(r[9] ?? '').trim()}-${(r[13] ?? '').trim()}`,
      area,
      areaNormalized: normalizeAreaName(area),
      marketingGroup: (r[1] ?? '').trim(),
      locator: (r[2] ?? '').trim(),
      soDate: normalizeSheetDate(r[3]),
      promisedDate: normalizeSheetDate(r[4]),
      salesOrder,
      businessPartner: (r[6] ?? '').trim(),
      poNo: (r[7] ?? '').trim(),
      sjDate: normalizeSheetDate(r[8]),
      suratJalan: (r[9] ?? '').trim(),
      pic: (r[10] ?? '').trim(),
      category: (r[11] ?? '').trim(),
      type: (r[12] ?? '').trim(),
      kodeBarang: (r[13] ?? '').trim(),
      nama: (r[14] ?? '').trim(),
      volume: round2(parseSmartNumber(r[15])),
      sjDraft,
      sjInProgress,
      routeDraft,
      routeComplete,
      sjComplete,
      ePod,
      pod,
      totalVolume: round2(parseSmartNumber(r[23])),
      faktur,
      shipmentLocation: (r[25] ?? '').trim(),
      isSjComplete: isMarked(sjComplete),
      isPodComplete: isMarked(pod) || isMarked(ePod),
      isFakturReady: isMarked(faktur),
    });
  }

  const dateRange =
    fromDate && toDate
      ? fromDate === toDate
        ? fromDate
        : `${fromDate} s/d ${toDate}`
      : fromDate || toDate || '-';

  return { dateRange, items };
}

export function analyzeCoData(items: CoItem[]): CoSummary {
  const soSet = new Set<string>();
  const sjSet = new Set<string>();
  const areaMap = new Map<
    string,
    { area: string; count: number; sjCompleteCount: number; podCompleteCount: number; totalVolume: number }
  >();

  let sjDraftCount = 0;
  let sjInProgressCount = 0;
  let sjCompleteCount = 0;
  let podCompleteCount = 0;
  let ePodCount = 0;
  let fakturCount = 0;
  let totalVolume = 0;

  const isMarked = (val: string | undefined) => {
    const s = (val ?? '').trim().toLowerCase();
    if (!s) return false;
    return !['-', '0', 'n', 'no', 'false', 'tidak', 'null'].includes(s);
  };

  for (const item of items) {
    if (item.salesOrder) soSet.add(item.salesOrder);
    if (item.suratJalan) sjSet.add(item.suratJalan);
    if (isMarked(item.sjDraft)) sjDraftCount += 1;
    if (isMarked(item.sjInProgress)) sjInProgressCount += 1;
    if (item.isSjComplete) sjCompleteCount += 1;
    if (item.isPodComplete) podCompleteCount += 1;
    if (isMarked(item.ePod)) ePodCount += 1;
    if (item.isFakturReady) fakturCount += 1;
    totalVolume = round2(totalVolume + item.totalVolume);

    const aKey = item.areaNormalized || 'Lainnya';
    const cur = areaMap.get(aKey) ?? {
      area: aKey,
      count: 0,
      sjCompleteCount: 0,
      podCompleteCount: 0,
      totalVolume: 0,
    };
    cur.count += 1;
    if (item.isSjComplete) cur.sjCompleteCount += 1;
    if (item.isPodComplete) cur.podCompleteCount += 1;
    cur.totalVolume = round2(cur.totalVolume + item.totalVolume);
    areaMap.set(aKey, cur);
  }

  return {
    totalRows: items.length,
    uniqueSoCount: soSet.size,
    uniqueSjCount: sjSet.size,
    sjDraftCount,
    sjInProgressCount,
    sjCompleteCount,
    podCompleteCount,
    ePodCount,
    fakturCount,
    totalVolume,
    byArea: Array.from(areaMap.values()).sort((a, b) => b.count - a.count),
  };
}

/**
 * Parses `MMR_iDempiere` (10 cols, R2 header):
 * Locator(0), PO No(1), Date Ordered(2), Movement Date(3), MMR No(4),
 * Business Partner(5), UOM(6), Product(7), Quantity(8), SO No(9)
 */
export function parseMmrCsv(csvText: string): { paramRange: string; items: MmrItem[] } {
  const rows = parseCsv(csvText);
  let paramRange = '';
  let headerIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 8); i++) {
    const row = rows[i];
    if ((row[1] ?? '').trim().toLowerCase().includes('movement date') && row[3]) {
      paramRange = (row[3] ?? '').trim();
    }
    if (
      (row[0] ?? '').trim().toLowerCase() === 'locator' &&
      (row[4] ?? '').trim().toLowerCase() === 'mmr no'
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx < 0) headerIdx = 2;

  const items: MmrItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 9) continue;
    const locator = (r[0] ?? '').trim();
    const mmrNo = (r[4] ?? '').trim();
    if (!locator || locator.startsWith('Σ') || !mmrNo) continue;

    items.push({
      id: `mmr-${i}-${mmrNo}-${(r[7] ?? '').trim()}`,
      locator,
      areaNormalized: inferAreaFromLocator(locator),
      poNo: (r[1] ?? '').trim(),
      dateOrdered: normalizeSheetDate(r[2]),
      movementDate: normalizeSheetDate(r[3]),
      mmrNo,
      businessPartner: (r[5] ?? '').trim(),
      uom: (r[6] ?? '').trim(),
      product: (r[7] ?? '').trim(),
      quantity: round2(parseSmartNumber(r[8])),
      soNo: (r[9] ?? '').trim(),
    });
  }

  return { paramRange, items };
}

/**
 * Parses `Master_Produk` (15 cols, R0 header):
 * Kode Produk(0), Nama Produk(1), Satuan(2), Kategori(3),
 * RPH JKT(4), RPH KRW(5), RPH SMG(6), RPH SBY(7), RPH JBR(8),
 * RPH PTK(9), RPH BJM(10), RPH PKB(11), RPH MDN(12), RPH PLB(13), RPH MKS(14)
 */
export function parseMasterProdukCsv(
  csvText: string,
  mts2SearchKeys?: Set<string>
): MasterProdukItem[] {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];

  let headerIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 5); i++) {
    if ((rows[i][0] ?? '').trim().toLowerCase().includes('kode produk')) {
      headerIdx = i;
      break;
    }
  }

  const items: MasterProdukItem[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 4) continue;
    const kodeProduk = (r[0] ?? '').trim();
    const namaProduk = (r[1] ?? '').trim();
    if (!kodeProduk && !namaProduk) continue;

    items.push({
      id: `mp-${i}-${kodeProduk}`,
      kodeProduk,
      namaProduk,
      satuan: (r[2] ?? '').trim(),
      kategori: (r[3] ?? '').trim(),
      rphJkt: round2(parseSmartNumber(r[4])),
      rphKrw: round2(parseSmartNumber(r[5])),
      rphSmg: round2(parseSmartNumber(r[6])),
      rphSby: round2(parseSmartNumber(r[7])),
      rphJbr: round2(parseSmartNumber(r[8])),
      rphPtk: round2(parseSmartNumber(r[9])),
      rphBjm: round2(parseSmartNumber(r[10])),
      rphPkb: round2(parseSmartNumber(r[11])),
      rphMdn: round2(parseSmartNumber(r[12])),
      rphPlb: round2(parseSmartNumber(r[13])),
      rphMks: round2(parseSmartNumber(r[14])),
      hasSystemStock: mts2SearchKeys ? mts2SearchKeys.has(kodeProduk.toUpperCase()) : false,
    });
  }

  return items;
}

export function buildAreaOverview(params: {
  areas: string[];
  mts2Items: Mts2Item[];
  pokItems: PokItem[];
  imIpItems: InventoryMoveItem[];
  imItems: InventoryMoveItem[];
  tarikanDocs: OutstandingDoc[];
  coItems: CoItem[];
}): AreaOverviewRow[] {
  const map = new Map<string, AreaOverviewRow>();
  const ensure = (areaName: string): AreaOverviewRow => {
    const key = normalizeAreaName(areaName) || 'Lainnya';
    let row = map.get(key);
    if (!row) {
      row = {
        area: key,
        mts2SkuCount: 0,
        mts2TotalQty: 0,
        mts2ZeroCount: 0,
        mts2NegativeCount: 0,
        pokHangingCount: 0,
        pokNoDocCount: 0,
        pokTotalQty: 0,
        imIpCount: 0,
        imRegulerCount: 0,
        tarikanDocsCount: 0,
        coRowsCount: 0,
        coPendingPodCount: 0,
      };
      map.set(key, row);
    }
    return row;
  };

  for (const area of params.areas) {
    if (area) ensure(area);
  }

  for (const m of params.mts2Items) {
    const row = ensure(m.area);
    row.mts2SkuCount += 1;
    row.mts2TotalQty = round2(row.mts2TotalQty + m.lastQty);
    if (Math.abs(m.lastQty) < 0.01) row.mts2ZeroCount += 1;
    if (m.lastQty < -0.01) row.mts2NegativeCount += 1;
  }

  for (const p of params.pokItems) {
    if (p.auditStatus === 'clear') continue;
    const row = ensure(p.cabang);
    row.pokHangingCount += 1;
    row.pokTotalQty = round2(row.pokTotalQty + p.lastQty);
    if (p.auditStatus === 'tanpa_dokumen') row.pokNoDocCount += 1;
  }

  for (const im of params.imIpItems) {
    ensure(im.branchTo || im.branchFrom).imIpCount += 1;
  }

  for (const im of params.imItems) {
    ensure(im.branchTo || im.branchFrom).imRegulerCount += 1;
  }

  for (const d of params.tarikanDocs) {
    if (d.area && d.area !== 'Semua Area') {
      ensure(d.area).tarikanDocsCount += 1;
    }
  }

  for (const c of params.coItems) {
    const row = ensure(c.areaNormalized);
    row.coRowsCount += 1;
    if (!c.isPodComplete) row.coPendingPodCount += 1;
  }

  return Array.from(map.values()).sort(
    (a, b) => b.mts2SkuCount - a.mts2SkuCount || b.pokHangingCount - a.pokHangingCount
  );
}

export function buildOverviewInsights(params: {
  areaOverview: AreaOverviewRow[];
  pokSummary: PokAnalysisSummary;
  imIpSummary: InventoryMoveSummary;
  coSummary: CoSummary;
  tarikanSummary: OutstandingSummary;
  mts2UnregisteredCount: number;
  selectedArea: string;
}): OverviewInsight[] {
  const insights: OverviewInsight[] = [];

  if (params.pokSummary.noDocCount > 0) {
    const topBranch = [...params.pokSummary.byBranch].sort(
      (a, b) => b.noDocRows - a.noDocRows
    )[0];
    insights.push({
      id: 'pok-no-doc',
      severity: 'critical',
      title: `${params.pokSummary.noDocCount} baris stok POK belum memiliki dokumen MM`,
      detail: topBranch
        ? `${topBranch.cabang} menyumbang ${topBranch.noDocRows} baris tanpa dokumen dari total ${params.pokSummary.hangingSkuCount} baris POK menggantung (${params.pokSummary.linkedToImIpCount} sudah terdeteksi di IM_IP).`
        : 'Periksa tab Update MTS POK untuk menyelesaikan dokumen penerimaan.',
      area: topBranch?.cabang,
      targetTab: 'pok',
    });
  }

  if (params.coSummary.totalRows > 0 && params.coSummary.podCompleteCount < params.coSummary.totalRows) {
    const pendingPod = params.coSummary.totalRows - params.coSummary.podCompleteCount;
    insights.push({
      id: 'co-pending-pod',
      severity: 'warning',
      title: `${pendingPod} baris Surat Jalan (CO) belum tercatat POD lengkap`,
      detail: `Dari ${params.coSummary.totalRows} baris CO (${params.coSummary.uniqueSjCount} SJ unik), ${params.coSummary.sjCompleteCount} sudah SJ Complete dan ${params.coSummary.podCompleteCount} sudah POD/E-POD.`,
      targetTab: 'co',
    });
  }

  if (params.imIpSummary.totalLines > 0) {
    const topDest = params.imIpSummary.byBranchTo[0];
    insights.push({
      id: 'im-ip-transit',
      severity: 'info',
      title: `${params.imIpSummary.uniqueDocs} dokumen Inventory Move Pengepokan (IM_IP) In Progress`,
      detail: topDest
        ? `Tujuan terbesar: ${topDest.branch} (${topDest.count} baris, ${Math.round(topDest.totalWeightKg).toLocaleString('id-ID')} kg) pada ${params.imIpSummary.uniqueRoutes} route pengiriman.`
        : `Total ${params.imIpSummary.totalLines} baris pengepokan sedang berjalan.`,
      area: topDest?.branch,
      targetTab: 'im',
    });
  }

  if (params.mts2UnregisteredCount > 0 && (!params.selectedArea || params.selectedArea === 'ALL')) {
    insights.push({
      id: 'mts2-master-gap',
      severity: 'warning',
      title: `${params.mts2UnregisteredCount} SKU di MTS2 belum terdaftar di Master_Produk`,
      detail: 'Terdapat Search Key pada tarikan MTS2 yang tidak ditemukan pada tabel referensi Master_Produk (Kode Produk).',
      targetTab: 'master',
    });
  }

  if (params.tarikanSummary.total > 0 && insights.length < 4) {
    const topMenu = params.tarikanSummary.byMenu[0];
    insights.push({
      id: 'tarikan-outstanding',
      severity: 'info',
      title: `${params.tarikanSummary.total} dokumen outstanding aktif pada sheet Tarikan`,
      detail: topMenu
        ? `Didominasi menu ${topMenu.menu} (${topMenu.count} dokumen Draft/In Progress).`
        : 'Pantau antrean dokumen Draft dan In Progress pada menu Outstanding.',
      targetTab: 'outstanding',
    });
  }

  return insights.slice(0, 4);
}

export function matchesAreaQuery<T>(
  items: T[],
  areaFilter: string,
  getArea: (item: T) => string | undefined | null
): T[] {
  if (!areaFilter || areaFilter === 'ALL') return items;
  return items.filter((item) => areaMatchesFilter(getArea(item), areaFilter));
}
