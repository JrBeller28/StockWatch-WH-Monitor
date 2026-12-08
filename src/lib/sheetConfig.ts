export const TARGET_WORKBOOK_BASE_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vSbvA_5FOxi2-nkfz8iJbptOhDfBCLM5LnTwrVLeJ4pf1hlGjSBywsTXQYYtEjuo0DY2M63wcJmc0tP';

export const TARGET_WORKBOOK_PUBHTML_URL = `${TARGET_WORKBOOK_BASE_URL}/pubhtml`;

export interface WorkbookTabConfig {
  name: string;
  fallbackGid: string;
  category: 'Stok & Ledger' | 'Inventory Move' | 'Outstanding' | 'Penjualan & Penerimaan' | 'Master';
}

export const WORKBOOK_TABS: WorkbookTabConfig[] = [
  { name: 'Info', fallbackGid: '1342351901', category: 'Stok & Ledger' },
  { name: 'MTS2', fallbackGid: '263347272', category: 'Stok & Ledger' },
  { name: 'Data', fallbackGid: '1096265101', category: 'Stok & Ledger' },
  { name: 'Update MTS POK', fallbackGid: '32687697', category: 'Stok & Ledger' },
  { name: 'IM_IP', fallbackGid: '39909118', category: 'Inventory Move' },
  { name: 'IM', fallbackGid: '978352399', category: 'Inventory Move' },
  { name: 'Tarikan', fallbackGid: '1541449669', category: 'Outstanding' },
  { name: 'OUT1', fallbackGid: '1097630647', category: 'Outstanding' },
  { name: 'CO', fallbackGid: '1141134430', category: 'Penjualan & Penerimaan' },
  { name: 'MMR_iDempiere', fallbackGid: '1760513548', category: 'Penjualan & Penerimaan' },
  { name: 'Master_Produk', fallbackGid: '1657911583', category: 'Master' },
];

export const BOT_SHEET_CONFIG = {
  baseUrl: TARGET_WORKBOOK_BASE_URL,
  pubHtmlUrl: TARGET_WORKBOOK_PUBHTML_URL,
  fallbackGids: Object.fromEntries(
    WORKBOOK_TABS.map((tab) => [tab.name, tab.fallbackGid])
  ) as Record<string, string>,
};

export const KNOWN_BRANCH_AREAS = [
  'Jakarta',
  'Karawang',
  'Semarang',
  'Surabaya',
  'Jember',
  'Pontianak',
  'Banjarmasin',
  'Palembang',
  'Pekanbaru',
  'Medan',
  'Makassar',
  'Cikarang',
  'Gresik',
  'Manado',
  'Margomulyo',
] as const;

const LOCATOR_PREFIX_TO_AREA: Record<string, string> = {
  JKT: 'Jakarta',
  KRW: 'Karawang',
  SMG: 'Semarang',
  SBY: 'Surabaya',
  JBR: 'Jember',
  PTK: 'Pontianak',
  BJM: 'Banjarmasin',
  PLB: 'Palembang',
  PKB: 'Pekanbaru',
  MDN: 'Medan',
  MKS: 'Makassar',
  CKR: 'Cikarang',
  GRS: 'Gresik',
  MND: 'Manado',
  MGM: 'Margomulyo',
};

/**
 * Normalizes area names across sheets:
 * - "01-Jakarta" (from CO) -> "Jakarta"
 * - "AMT-JKT - ..." or "JKT" -> "Jakarta"
 */
export function normalizeAreaName(raw: string | undefined | null): string {
  const s = (raw ?? '').trim();
  if (!s) return '';
  // Strip numeric prefix like "01-Jakarta", "08-Semarang"
  const stripped = s.replace(/^\d{1,2}\s*-\s*/, '').trim();
  const upper = stripped.toUpperCase();
  if (LOCATOR_PREFIX_TO_AREA[upper]) {
    return LOCATOR_PREFIX_TO_AREA[upper];
  }
  const exactKnown = KNOWN_BRANCH_AREAS.find(
    (a) => a.toLowerCase() === stripped.toLowerCase()
  );
  return exactKnown ?? stripped;
}

export function inferAreaFromLocator(locator: string | undefined | null): string {
  const loc = (locator ?? '').trim().toUpperCase();
  if (!loc) return 'Lainnya';
  // Match tokens like "AMT-JKT", "POK-SBY", "JKT-...", etc.
  for (const [code, area] of Object.entries(LOCATOR_PREFIX_TO_AREA)) {
    const regex = new RegExp(`(?:^|[-_\\s])${code}(?:$|[-_\\s0-9])`);
    if (regex.test(loc)) return area;
  }
  return 'Lainnya';
}

export function areaMatchesFilter(
  candidateArea: string | undefined | null,
  filterArea: string | undefined | null
): boolean {
  const filter = normalizeAreaName(filterArea);
  if (!filter || filter.toUpperCase() === 'ALL') return true;
  const candidate = normalizeAreaName(candidateArea);
  if (!candidate) return false;
  return candidate.toLowerCase() === filter.toLowerCase();
}
