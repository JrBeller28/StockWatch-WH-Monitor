export interface BotInfo {
  lastUpdated: string;
  totalRows: number;
  totalCols: number;
  sourceLabel: string;
  mts2PulledAt: string;
  mts2Period: string;
  mts2TotalRows: number;
  dataLedgerDate: string;
  dataLedgerPulledAt: string;
  dataLedgerTotalRows: number;
  tarikanPulledAt: string;
  tarikanTotalRows: number;
  out1TotalRows: number;
  pokTotalRows: number;
  imIpPulledAt: string;
  imIpTotalRows: number;
  imPulledAt: string;
  imTotalRows: number;
  coDateRange: string;
  coTotalRows: number;
  mmrParamRange: string;
  mmrTotalRows: number;
  masterProdukTotalRows: number;
}

export interface SheetTabStatus {
  tabName: string;
  gid: string;
  category: 'Stok & Ledger' | 'Inventory Move' | 'Outstanding' | 'Penjualan & Penerimaan' | 'Master';
  rowCount: number;
  lastUpdated: string;
  available: boolean;
  error?: string;
}

export interface Mts2Item {
  id: string;
  whGroup: string;
  whType: string;
  area: string;
  locator: string;
  parentGroup: string;
  classification: string;
  searchKey: string;
  name: string;
  uom: string;
  startQty: number;
  mrExternal: number;
  mrInternal: number;
  crPlus: number;
  matToPlus: number;
  prodPlus: number;
  shipExtMinus: number;
  shipIntMinus: number;
  vendRetMinus: number;
  matFromMinus: number;
  pMinus: number;
  adjPlus: number;
  internalUse: number;
  lastQty: number;
}

export type PokAuditStatus = 'tanpa_dokumen' | 'selisih_parsial' | 'siap_terima' | 'clear';

export interface PokItem {
  id: string;
  cabang: string;
  locator: string;
  searchKey: string;
  name: string;
  uom: string;
  startQty: number;
  mr: number;
  crPlus: number;
  matToPlus: number;
  prodPlus: number;
  shipMinus: number;
  vendRetMinus: number;
  matFromMinus: number;
  pMinus: number;
  adjPlus: number;
  lastQty: number;
  moveQty: number;
  selisih: number;
  docNo: string;
  movementDate: string;
  agingDays: number | null;
  auditStatus: PokAuditStatus;
  linkedImIpRouteNo?: string;
  linkedImIpDriver?: string;
  linkedImIpVehicle?: string;
  linkedImIpRouteStatus?: string;
}

export interface PokLedgerItem {
  id: string;
  cabang: string;
  locator: string;
  searchKey: string;
  name: string;
  uom: string;
  startQty: number;
  mr: number;
  crPlus: number;
  matToPlus: number;
  prodPlus: number;
  shipMinus: number;
  vendRetMinus: number;
  matFromMinus: number;
  pMinus: number;
  adjPlus: number;
  lastQty: number;
}

export interface PokBranchBreakdown {
  cabang: string;
  totalRows: number;
  hangingRows: number;
  noDocRows: number;
  partialMismatchRows: number;
  readyToReceiveRows: number;
  totalLastQty: number;
  totalMoveQty: number;
  totalAbsSelisih: number;
}

export interface PokAgingBuckets {
  lt7Days: number;
  d7To14: number;
  d15To30: number;
  gt30Days: number;
  unknownDate: number;
}

export interface PokAnalysisSummary {
  totalRows: number;
  hangingSkuCount: number;
  totalHangingQty: number;
  totalMoveQty: number;
  totalAbsSelisih: number;
  noDocCount: number;
  partialMismatchCount: number;
  readyToReceiveCount: number;
  clearCount: number;
  linkedToImIpCount: number;
  byBranch: PokBranchBreakdown[];
  aging: PokAgingBuckets;
}

export type InventoryMoveKind = 'pengepokan' | 'reguler';

export interface InventoryMoveItem {
  id: string;
  kind: InventoryMoveKind;
  organization: string;
  branchFrom: string;
  locatorFrom: string;
  branchTo: string;
  locatorTo: string;
  movementDate: string;
  docNo: string;
  docType: string;
  docStatus: string;
  productCategory: string;
  productParentGroup: string;
  productValue: string;
  productName: string;
  uom: string;
  volumeM3: number;
  weightKg: number;
  movementQty: number;
  totalVolumeM3: number;
  totalWeightKg: number;
  routeNo: string;
  routeDate: string;
  routeVehicle: string;
  routeCarType: string;
  routeDriver: string;
  routeStatus: string;
}

export interface InventoryMoveSummary {
  totalLines: number;
  uniqueDocs: number;
  uniqueRoutes: number;
  totalQty: number;
  totalWeightKg: number;
  totalVolumeM3: number;
  byBranchTo: Array<{ branch: string; count: number; totalQty: number; totalWeightKg: number }>;
  byRouteStatus: Array<{ status: string; count: number }>;
}

export type OutstandingSource = 'tarikan' | 'out1';

export interface OutstandingDoc {
  id: string;
  source: OutstandingSource;
  menu: string;
  status: string;
  createdBy: string;
  docNo: string;
  docDate: string;
  area: string;
}

export interface OutstandingSummary {
  total: number;
  byStatus: Array<{ status: string; count: number }>;
  byMenu: Array<{ menu: string; count: number }>;
  byArea: Array<{ area: string; count: number }>;
}

export interface CoItem {
  id: string;
  area: string;
  areaNormalized: string;
  marketingGroup: string;
  locator: string;
  soDate: string;
  promisedDate: string;
  salesOrder: string;
  businessPartner: string;
  poNo: string;
  sjDate: string;
  suratJalan: string;
  pic: string;
  category: string;
  type: string;
  kodeBarang: string;
  nama: string;
  volume: number;
  sjDraft: string;
  sjInProgress: string;
  routeDraft: string;
  routeComplete: string;
  sjComplete: string;
  ePod: string;
  pod: string;
  totalVolume: number;
  faktur: string;
  shipmentLocation: string;
  isSjComplete: boolean;
  isPodComplete: boolean;
  isFakturReady: boolean;
}

export interface CoSummary {
  totalRows: number;
  uniqueSoCount: number;
  uniqueSjCount: number;
  sjDraftCount: number;
  sjInProgressCount: number;
  sjCompleteCount: number;
  podCompleteCount: number;
  ePodCount: number;
  fakturCount: number;
  totalVolume: number;
  byArea: Array<{ area: string; count: number; sjCompleteCount: number; podCompleteCount: number; totalVolume: number }>;
}

export interface MmrItem {
  id: string;
  locator: string;
  areaNormalized: string;
  poNo: string;
  dateOrdered: string;
  movementDate: string;
  mmrNo: string;
  businessPartner: string;
  uom: string;
  product: string;
  quantity: number;
  soNo: string;
}

export interface MasterProdukItem {
  id: string;
  kodeProduk: string;
  namaProduk: string;
  satuan: string;
  kategori: string;
  rphJkt: number;
  rphKrw: number;
  rphSmg: number;
  rphSby: number;
  rphJbr: number;
  rphPtk: number;
  rphBjm: number;
  rphPkb: number;
  rphMdn: number;
  rphPlb: number;
  rphMks: number;
  hasSystemStock: boolean;
}

export interface AreaOverviewRow {
  area: string;
  mts2SkuCount: number;
  mts2TotalQty: number;
  mts2ZeroCount: number;
  mts2NegativeCount: number;
  pokHangingCount: number;
  pokNoDocCount: number;
  pokTotalQty: number;
  imIpCount: number;
  imRegulerCount: number;
  tarikanDocsCount: number;
  coRowsCount: number;
  coPendingPodCount: number;
}

export interface OverviewInsight {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  area?: string;
  targetTab?: string;
}

export interface DashboardSummaryResponse {
  generatedAt: string;
  isCached: boolean;
  botInfo: BotInfo;
  areas: string[];
  sheetStatuses: SheetTabStatus[];
  areaOverview: AreaOverviewRow[];
  mts2Summary: {
    totalRows: number;
    totalLastQty: number;
    zeroCount: number;
    negativeCount: number;
    unregisteredInMasterCount: number;
    areas: string[];
    whTypes: string[];
  };
  pokSummary: PokAnalysisSummary;
  pokLedgerCount: number;
  imIpSummary: InventoryMoveSummary;
  imSummary: InventoryMoveSummary;
  tarikanSummary: OutstandingSummary;
  out1Summary: OutstandingSummary;
  coSummary: CoSummary;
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
  overviewInsights: OverviewInsight[];
  errors: string[];
}

export type AiDatasetKind =
  | 'area_overview'
  | 'mts2'
  | 'pok'
  | 'pok_ledger'
  | 'inventory_move'
  | 'outstanding'
  | 'co'
  | 'mmr'
  | 'master_produk';

export interface AiResultDataset {
  id: string;
  title: string;
  subtitle: string;
  kind: AiDatasetKind;
  totalMatched: number;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

export interface AiAnalyzeResponse {
  answer: string;
  datasets: AiResultDataset[];
  toolsUsed: string[];
}
