import type {
  CoItem,
  InventoryMoveItem,
  MasterProdukItem,
  MmrItem,
  Mts2Item,
  OutstandingDoc,
  PokAuditStatus,
  PokItem,
  PokLedgerItem,
} from './types';

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatSignedNumber(value: number): string {
  const formatted = formatNumber(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return '0';
}

export function pokStatusLabel(status: PokAuditStatus): string {
  if (status === 'tanpa_dokumen') return 'Tanpa Dokumen MM';
  if (status === 'selisih_parsial') return 'Selisih Parsial';
  if (status === 'siap_terima') return 'Siap Diterima';
  return 'Selesai (Clear)';
}

export type Mts2StockFilter = 'ALL' | 'POSITIVE' | 'ZERO' | 'NEGATIVE' | 'UNREGISTERED';
export type Mts2SortOption = 'QTY_DESC' | 'QTY_ASC' | 'SKU_ASC';

export function filterMts2Items(
  items: Mts2Item[],
  opts: {
    whType?: string;
    stockFilter?: Mts2StockFilter;
    search?: string;
    sortBy?: Mts2SortOption;
    masterKodeSet?: Set<string>;
  }
): Mts2Item[] {
  const q = (opts.search ?? '').trim().toLowerCase();
  const whType = opts.whType ?? 'ALL';
  const stockFilter = opts.stockFilter ?? 'ALL';

  const filtered = items.filter((item) => {
    if (whType !== 'ALL' && item.whType !== whType) return false;
    if (stockFilter === 'POSITIVE' && item.lastQty <= 0.009) return false;
    if (stockFilter === 'ZERO' && Math.abs(item.lastQty) >= 0.01) return false;
    if (stockFilter === 'NEGATIVE' && item.lastQty >= -0.009) return false;
    if (
      stockFilter === 'UNREGISTERED' &&
      opts.masterKodeSet &&
      opts.masterKodeSet.has(item.searchKey.toUpperCase())
    ) {
      return false;
    }

    if (q) {
      return (
        item.searchKey.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.locator.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q) ||
        item.whType.toLowerCase().includes(q) ||
        item.parentGroup.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sortBy = opts.sortBy ?? 'QTY_DESC';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'QTY_ASC') return a.lastQty - b.lastQty || a.searchKey.localeCompare(b.searchKey);
    if (sortBy === 'SKU_ASC') return a.searchKey.localeCompare(b.searchKey);
    return b.lastQty - a.lastQty || a.searchKey.localeCompare(b.searchKey);
  });
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(header: string[], rows: Array<Array<unknown>>): string {
  return (
    '\uFEFF' +
    [
      header.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\r\n')
  );
}

export function buildMts2Csv(items: Mts2Item[]): string {
  return toCsv(
    [
      'Area',
      'WH Group',
      'WH Type',
      'Locator',
      'Parent Group',
      'Classification',
      'Search Key',
      'Name',
      'UOM',
      'Start Qty',
      'MR External',
      'MR Internal',
      'CR+',
      'MatTO+',
      'Prod+',
      'Ship Ext-',
      'Ship Int-',
      'VendRet-',
      'MatFrom-',
      'P-',
      'Adj+',
      'Internal Use',
      'Last Qty',
    ],
    items.map((i) => [
      i.area,
      i.whGroup,
      i.whType,
      i.locator,
      i.parentGroup,
      i.classification,
      i.searchKey,
      i.name,
      i.uom,
      i.startQty,
      i.mrExternal,
      i.mrInternal,
      i.crPlus,
      i.matToPlus,
      i.prodPlus,
      i.shipExtMinus,
      i.shipIntMinus,
      i.vendRetMinus,
      i.matFromMinus,
      i.pMinus,
      i.adjPlus,
      i.internalUse,
      i.lastQty,
    ])
  );
}

export function buildPokCsv(items: PokItem[]): string {
  return toCsv(
    [
      'Cabang',
      'Locator POK',
      'Search Key',
      'Nama Barang',
      'UOM',
      'Start Qty',
      'MR',
      'MatTO+',
      'MatFrom-',
      'Last Qty',
      'Move Qty',
      'Selisih',
      'No. Document',
      'Route IM_IP',
      'Driver IM_IP',
      'Movement Date',
      'Aging (Hari)',
      'Status Audit',
    ],
    items.map((item) => [
      item.cabang,
      item.locator,
      item.searchKey,
      item.name,
      item.uom,
      item.startQty,
      item.mr,
      item.matToPlus,
      item.matFromMinus,
      item.lastQty,
      item.moveQty,
      item.selisih,
      item.docNo,
      item.linkedImIpRouteNo || '-',
      item.linkedImIpDriver || '-',
      item.movementDate,
      item.agingDays ?? '-',
      pokStatusLabel(item.auditStatus),
    ])
  );
}

export function buildPokLedgerCsv(items: PokLedgerItem[]): string {
  return toCsv(
    [
      'Cabang',
      'Locator',
      'Search Key',
      'Nama Barang',
      'UOM',
      'Start Qty',
      'MR',
      'CR+',
      'MatTO+',
      'Prod+',
      'Ship-',
      'VendRet-',
      'MatFrom-',
      'P-',
      'Adj+',
      'Last Qty',
    ],
    items.map((i) => [
      i.cabang,
      i.locator,
      i.searchKey,
      i.name,
      i.uom,
      i.startQty,
      i.mr,
      i.crPlus,
      i.matToPlus,
      i.prodPlus,
      i.shipMinus,
      i.vendRetMinus,
      i.matFromMinus,
      i.pMinus,
      i.adjPlus,
      i.lastQty,
    ])
  );
}

export function buildInventoryMoveCsv(items: InventoryMoveItem[]): string {
  return toCsv(
    [
      'Jenis',
      'Branch From',
      'Locator From',
      'Branch To',
      'Locator To',
      'Movement Date',
      'Document No.',
      'Document Type',
      'Status',
      'Product Value',
      'Product Name',
      'UoM',
      'Movement Qty',
      'Total Weight (Kg)',
      'Total Volume (M3)',
      'Route No',
      'Route Vehicle',
      'Route Driver',
      'Route Status',
    ],
    items.map((i) => [
      i.kind === 'pengepokan' ? 'IM_IP (Pengepokan)' : 'IM (Reguler)',
      i.branchFrom,
      i.locatorFrom,
      i.branchTo,
      i.locatorTo,
      i.movementDate,
      i.docNo,
      i.docType,
      i.docStatus,
      i.productValue,
      i.productName,
      i.uom,
      i.movementQty,
      i.totalWeightKg,
      i.totalVolumeM3,
      i.routeNo,
      i.routeVehicle,
      i.routeDriver,
      i.routeStatus,
    ])
  );
}

export function buildOutstandingCsv(items: OutstandingDoc[]): string {
  return toCsv(
    ['Sumber Sheet', 'Area', 'Menu', 'Status', 'No. Dokumen', 'Tanggal', 'Created By'],
    items.map((d) => [d.source.toUpperCase(), d.area, d.menu, d.status, d.docNo, d.docDate, d.createdBy])
  );
}

export function buildCoCsv(items: CoItem[]): string {
  return toCsv(
    [
      'Area',
      'Marketing Group',
      'Locator',
      'Tanggal SO',
      'Promised Date',
      'Sales Order',
      'Business Partner',
      'No PO',
      'Tanggal SJ',
      'Surat Jalan',
      'PIC',
      'Category',
      'Type',
      'Kode Barang',
      'Nama Barang',
      'Total Volume',
      'SJ Draft',
      'SJ InProgress',
      'Route Complete',
      'SJ Complete',
      'E-POD',
      'POD',
      'Faktur',
    ],
    items.map((c) => [
      c.area,
      c.marketingGroup,
      c.locator,
      c.soDate,
      c.promisedDate,
      c.salesOrder,
      c.businessPartner,
      c.poNo,
      c.sjDate,
      c.suratJalan,
      c.pic,
      c.category,
      c.type,
      c.kodeBarang,
      c.nama,
      c.totalVolume,
      c.sjDraft,
      c.sjInProgress,
      c.routeComplete,
      c.sjComplete,
      c.ePod,
      c.pod,
      c.faktur,
    ])
  );
}

export function buildMmrCsv(items: MmrItem[]): string {
  return toCsv(
    ['Area', 'Locator', 'PO No', 'Date Ordered', 'Movement Date', 'MMR No', 'Business Partner', 'UOM', 'Product', 'Quantity', 'SO No'],
    items.map((m) => [
      m.areaNormalized,
      m.locator,
      m.poNo,
      m.dateOrdered,
      m.movementDate,
      m.mmrNo,
      m.businessPartner,
      m.uom,
      m.product,
      m.quantity,
      m.soNo,
    ])
  );
}

export function buildMasterProdukCsv(items: MasterProdukItem[]): string {
  return toCsv(
    [
      'Kode Produk',
      'Nama Produk',
      'Satuan',
      'Kategori',
      'Ada di MTS2',
      'RPH JKT',
      'RPH KRW',
      'RPH SMG',
      'RPH SBY',
      'RPH JBR',
      'RPH PTK',
      'RPH BJM',
      'RPH PKB',
      'RPH MDN',
      'RPH PLB',
      'RPH MKS',
    ],
    items.map((m) => [
      m.kodeProduk,
      m.namaProduk,
      m.satuan,
      m.kategori,
      m.hasSystemStock ? 'Ya' : 'Tidak',
      m.rphJkt,
      m.rphKrw,
      m.rphSmg,
      m.rphSby,
      m.rphJbr,
      m.rphPtk,
      m.rphBjm,
      m.rphPkb,
      m.rphMdn,
      m.rphPlb,
      m.rphMks,
    ])
  );
}
