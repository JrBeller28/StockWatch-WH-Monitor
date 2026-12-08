import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { AI_TOOL_DECLARATIONS, executeAiToolCall } from './src/lib/aiTools';
import { filterMts2Items, type Mts2SortOption, type Mts2StockFilter } from './src/lib/formatters';
import {
  BOT_SHEET_CONFIG,
  WORKBOOK_TABS,
  areaMatchesFilter,
} from './src/lib/sheetConfig';
import {
  analyzeCoData,
  analyzePokData,
  buildAreaOverview,
  buildOutstandingSummary,
  buildOverviewInsights,
  extractPubHtmlTabs,
  linkPokWithImIp,
  matchesAreaQuery,
  parseBotInfoCsv,
  parseCoCsv,
  parseInventoryMoveCsv,
  parseMasterProdukCsv,
  parseMmrCsv,
  parseMts2Csv,
  parseOutstandingCsv,
  parsePokCsv,
  parsePokDataLedgerCsv,
  round2,
  summarizeInventoryMove,
} from './src/lib/sheetParser';
import type {
  AiAnalyzeResponse,
  AiResultDataset,
  AreaOverviewRow,
  BotInfo,
  CoItem,
  DashboardSummaryResponse,
  InventoryMoveItem,
  MasterProdukItem,
  MmrItem,
  Mts2Item,
  OutstandingDoc,
  PokItem,
  PokLedgerItem,
  SheetTabStatus,
} from './src/lib/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 30000;

interface SyncedStore {
  generatedAt: string;
  timestampMs: number;
  botInfo: BotInfo;
  sheetStatuses: SheetTabStatus[];
  areas: string[];
  mts2Areas: string[];
  mts2WhTypes: string[];
  mts2TotalLastQty: number;
  mts2Items: Mts2Item[];
  pokLedgerItems: PokLedgerItem[];
  pokItems: PokItem[];
  imIpItems: InventoryMoveItem[];
  imItems: InventoryMoveItem[];
  tarikanDocs: OutstandingDoc[];
  out1Docs: OutstandingDoc[];
  coItems: CoItem[];
  mmrItems: MmrItem[];
  masterProdukItems: MasterProdukItem[];
  masterKodeSet: Set<string>;
  mts2SearchKeySet: Set<string>;
  mts2UnregisteredCount: number;
  areaOverview: AreaOverviewRow[];
  errors: string[];
}

let cachedStore: SyncedStore | null = null;
let inflightSync: Promise<SyncedStore> | null = null;

async function fetchText(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS,
  bustCache = false
): Promise<string> {
  const targetUrl = bustCache
    ? `${url}${url.includes('?') ? '&' : '?'}_cb=${Date.now()}`
    : url;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(targetUrl, {
        signal: controller.signal,
        cache: 'no-store',
        headers: {
          'User-Agent': 'StockWatch-ERP-Monitor/2.0',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} untuk ${url}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 400));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function syncAllSheets(bustCache = false): Promise<SyncedStore> {
  const errors: string[] = [];

  // 1. Discover all tabs dynamically from the single target workbook pubhtml
  let botTabs: Record<string, string> = { ...BOT_SHEET_CONFIG.fallbackGids };
  try {
    const botHtml = await fetchText(BOT_SHEET_CONFIG.pubHtmlUrl, FETCH_TIMEOUT_MS, bustCache);
    const discovered = extractPubHtmlTabs(botHtml);
    if (Object.keys(discovered).length > 0) {
      botTabs = { ...botTabs, ...discovered };
    }
  } catch (err) {
    errors.push(`Fallback GID digunakan: ${(err as Error).message}`);
  }

  const getTabUrl = (tabName: string) => {
    const gid = botTabs[tabName] || BOT_SHEET_CONFIG.fallbackGids[tabName];
    return `${BOT_SHEET_CONFIG.baseUrl}/pub?gid=${gid}&single=true&output=csv`;
  };

  // 2. Fetch all 11 workbook sheets in parallel
  const tabFetches = await Promise.allSettled(
    WORKBOOK_TABS.map(async (tab) => {
      const csv = await fetchText(getTabUrl(tab.name), FETCH_TIMEOUT_MS, bustCache);
      return { tab, gid: botTabs[tab.name] || tab.fallbackGid, csv };
    })
  );

  const csvByTab = new Map<string, string>();
  const statusMap = new Map<string, SheetTabStatus>();

  WORKBOOK_TABS.forEach((tab, idx) => {
    const res = tabFetches[idx];
    const gid = botTabs[tab.name] || tab.fallbackGid;
    if (res.status === 'fulfilled') {
      csvByTab.set(tab.name, res.value.csv);
      statusMap.set(tab.name, {
        tabName: tab.name,
        gid,
        category: tab.category,
        rowCount: 0,
        lastUpdated: '-',
        available: true,
      });
    } else {
      const msg = `Gagal tarik sheet ${tab.name}: ${res.reason?.message || String(res.reason)}`;
      errors.push(msg);
      statusMap.set(tab.name, {
        tabName: tab.name,
        gid,
        category: tab.category,
        rowCount: 0,
        lastUpdated: '-',
        available: false,
        error: msg,
      });
    }
  });

  // 3. Parse every tab
  const infoParsed = csvByTab.has('Info')
    ? parseBotInfoCsv(csvByTab.get('Info')!)
    : { lastUpdated: '-', totalRows: 0, totalCols: 0, sourceLabel: '-' };

  const mts2Parsed = csvByTab.has('MTS2')
    ? parseMts2Csv(csvByTab.get('MTS2')!)
    : { period: '-', pulledAt: '-', items: [] };

  const dataLedgerParsed = csvByTab.has('Data')
    ? parsePokDataLedgerCsv(csvByTab.get('Data')!)
    : { ledgerDate: '-', pulledAt: '-', items: [] };

  const rawPokItems = csvByTab.has('Update MTS POK')
    ? parsePokCsv(csvByTab.get('Update MTS POK')!)
    : [];

  const imIpParsed = csvByTab.has('IM_IP')
    ? parseInventoryMoveCsv(csvByTab.get('IM_IP')!, 'pengepokan')
    : { pulledAt: '-', items: [] };

  const imParsed = csvByTab.has('IM')
    ? parseInventoryMoveCsv(csvByTab.get('IM')!, 'reguler')
    : { pulledAt: '-', items: [] };

  const tarikanParsed = csvByTab.has('Tarikan')
    ? parseOutstandingCsv(csvByTab.get('Tarikan')!, 'tarikan')
    : { pulledAt: '-', docs: [] };

  const out1Parsed = csvByTab.has('OUT1')
    ? parseOutstandingCsv(csvByTab.get('OUT1')!, 'out1')
    : { pulledAt: '-', docs: [] };

  const coParsed = csvByTab.has('CO')
    ? parseCoCsv(csvByTab.get('CO')!)
    : { dateRange: '-', items: [] };

  const mmrParsed = csvByTab.has('MMR_iDempiere')
    ? parseMmrCsv(csvByTab.get('MMR_iDempiere')!)
    : { paramRange: '-', items: [] };

  // Cross-reference sets
  const mts2SearchKeySet = new Set(
    mts2Parsed.items.map((i) => i.searchKey.trim().toUpperCase()).filter(Boolean)
  );

  const masterProdukItems = csvByTab.has('Master_Produk')
    ? parseMasterProdukCsv(csvByTab.get('Master_Produk')!, mts2SearchKeySet)
    : [];

  const masterKodeSet = new Set(
    masterProdukItems.map((m) => m.kodeProduk.trim().toUpperCase()).filter(Boolean)
  );

  const mts2UnregisteredCount = Array.from(mts2SearchKeySet).filter(
    (k) => !masterKodeSet.has(k)
  ).length;

  const pokItems = linkPokWithImIp(rawPokItems, imIpParsed.items);

  // Update SheetTabStatus row counts & timestamps
  const updateStatus = (tabName: string, rowCount: number, lastUpdated: string) => {
    const st = statusMap.get(tabName);
    if (st && st.available) {
      st.rowCount = rowCount;
      st.lastUpdated = lastUpdated || '-';
    }
  };
  updateStatus('Info', infoParsed.totalRows || 4, infoParsed.lastUpdated);
  updateStatus('MTS2', mts2Parsed.items.length, mts2Parsed.pulledAt || mts2Parsed.period);
  updateStatus('Data', dataLedgerParsed.items.length, dataLedgerParsed.pulledAt || dataLedgerParsed.ledgerDate);
  updateStatus('Update MTS POK', pokItems.length, mts2Parsed.pulledAt || '-');
  updateStatus('IM_IP', imIpParsed.items.length, imIpParsed.pulledAt || infoParsed.lastUpdated);
  updateStatus('IM', imParsed.items.length, imParsed.pulledAt || '-');
  updateStatus('Tarikan', tarikanParsed.docs.length, tarikanParsed.pulledAt || '-');
  updateStatus('OUT1', out1Parsed.docs.length, infoParsed.lastUpdated || '-');
  updateStatus('CO', coParsed.items.length, coParsed.dateRange);
  updateStatus('MMR_iDempiere', mmrParsed.items.length, mmrParsed.paramRange);
  updateStatus('Master_Produk', masterProdukItems.length, 'Master SKU');

  const mts2Areas = Array.from(new Set(mts2Parsed.items.map((i) => i.area).filter(Boolean))).sort();
  const mts2WhTypes = Array.from(new Set(mts2Parsed.items.map((i) => i.whType).filter(Boolean))).sort();
  const mts2TotalLastQty = round2(mts2Parsed.items.reduce((acc, i) => acc + i.lastQty, 0));

  const allAreasSet = new Set<string>(mts2Areas);
  for (const p of pokItems) if (p.cabang && p.cabang !== 'Lainnya') allAreasSet.add(p.cabang);
  for (const c of coParsed.items) if (c.areaNormalized && c.areaNormalized !== 'Lainnya') allAreasSet.add(c.areaNormalized);
  for (const im of imIpParsed.items) if (im.branchTo) allAreasSet.add(im.branchTo);
  const areas = Array.from(allAreasSet).sort();

  const areaOverview = buildAreaOverview({
    areas,
    mts2Items: mts2Parsed.items,
    pokItems,
    imIpItems: imIpParsed.items,
    imItems: imParsed.items,
    tarikanDocs: tarikanParsed.docs,
    coItems: coParsed.items,
  });

  const botInfo: BotInfo = {
    lastUpdated: infoParsed.lastUpdated || '-',
    totalRows: infoParsed.totalRows,
    totalCols: infoParsed.totalCols,
    sourceLabel: infoParsed.sourceLabel || '-',
    mts2PulledAt: mts2Parsed.pulledAt || '-',
    mts2Period: mts2Parsed.period || '-',
    mts2TotalRows: mts2Parsed.items.length,
    dataLedgerDate: dataLedgerParsed.ledgerDate || '-',
    dataLedgerPulledAt: dataLedgerParsed.pulledAt || '-',
    dataLedgerTotalRows: dataLedgerParsed.items.length,
    tarikanPulledAt: tarikanParsed.pulledAt || '-',
    tarikanTotalRows: tarikanParsed.docs.length,
    out1TotalRows: out1Parsed.docs.length,
    pokTotalRows: pokItems.length,
    imIpPulledAt: imIpParsed.pulledAt || '-',
    imIpTotalRows: imIpParsed.items.length,
    imPulledAt: imParsed.pulledAt || '-',
    imTotalRows: imParsed.items.length,
    coDateRange: coParsed.dateRange || '-',
    coTotalRows: coParsed.items.length,
    mmrParamRange: mmrParsed.paramRange || '-',
    mmrTotalRows: mmrParsed.items.length,
    masterProdukTotalRows: masterProdukItems.length,
  };

  return {
    generatedAt: new Date().toISOString(),
    timestampMs: Date.now(),
    botInfo,
    sheetStatuses: WORKBOOK_TABS.map((t) => statusMap.get(t.name)!),
    areas,
    mts2Areas,
    mts2WhTypes,
    mts2TotalLastQty,
    mts2Items: mts2Parsed.items,
    pokLedgerItems: dataLedgerParsed.items,
    pokItems,
    imIpItems: imIpParsed.items,
    imItems: imParsed.items,
    tarikanDocs: tarikanParsed.docs,
    out1Docs: out1Parsed.docs,
    coItems: coParsed.items,
    mmrItems: mmrParsed.items,
    masterProdukItems,
    masterKodeSet,
    mts2SearchKeySet,
    mts2UnregisteredCount,
    areaOverview,
    errors,
  };
}

async function getStore(forceRefresh = false): Promise<{ store: SyncedStore; isCached: boolean }> {
  if (!forceRefresh && cachedStore && Date.now() - cachedStore.timestampMs < CACHE_TTL_MS) {
    return { store: cachedStore, isCached: true };
  }

  if (forceRefresh || !inflightSync) {
    inflightSync = syncAllSheets(forceRefresh)
      .then((fresh) => {
        cachedStore = fresh;
        return fresh;
      })
      .finally(() => {
        inflightSync = null;
      });
  }

  const store = await inflightSync;
  return { store, isCached: false };
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      cached: Boolean(cachedStore),
      generatedAt: cachedStore?.generatedAt ?? null,
    });
  });

  app.get('/api/dashboard', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const { store, isCached } = await getStore(force);
      const areaFilter = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';

      const mts2Filtered = matchesAreaQuery(store.mts2Items, areaFilter, (i) => i.area);
      const pokFiltered = matchesAreaQuery(store.pokItems, areaFilter, (i) => i.cabang);
      const pokLedgerFiltered = matchesAreaQuery(store.pokLedgerItems, areaFilter, (i) => i.cabang);
      const imIpFiltered =
        areaFilter && areaFilter !== 'ALL'
          ? store.imIpItems.filter(
              (i) => areaMatchesFilter(i.branchTo, areaFilter) || areaMatchesFilter(i.branchFrom, areaFilter)
            )
          : store.imIpItems;
      const imFiltered =
        areaFilter && areaFilter !== 'ALL'
          ? store.imItems.filter(
              (i) => areaMatchesFilter(i.branchTo, areaFilter) || areaMatchesFilter(i.branchFrom, areaFilter)
            )
          : store.imItems;
      const tarikanFiltered = matchesAreaQuery(store.tarikanDocs, areaFilter, (i) => i.area);
      const coFiltered = matchesAreaQuery(store.coItems, areaFilter, (i) => i.areaNormalized);
      const mmrFiltered = matchesAreaQuery(store.mmrItems, areaFilter, (i) => i.areaNormalized);

      const pokSummary = analyzePokData(pokFiltered);
      const imIpSummary = summarizeInventoryMove(imIpFiltered);
      const imSummary = summarizeInventoryMove(imFiltered);
      const tarikanSummary = buildOutstandingSummary(tarikanFiltered);
      const out1Summary = buildOutstandingSummary(store.out1Docs);
      const coSummary = analyzeCoData(coFiltered);

      let mts2TotalLastQty = 0;
      let mts2ZeroCount = 0;
      let mts2NegativeCount = 0;
      const filteredSearchKeys = new Set<string>();
      for (const m of mts2Filtered) {
        mts2TotalLastQty += m.lastQty;
        if (Math.abs(m.lastQty) < 0.01) mts2ZeroCount += 1;
        if (m.lastQty < -0.01) mts2NegativeCount += 1;
        if (m.searchKey) filteredSearchKeys.add(m.searchKey.toUpperCase());
      }
      const mts2UnregFiltered = Array.from(filteredSearchKeys).filter(
        (k) => !store.masterKodeSet.has(k)
      ).length;

      const filteredAreaOverview =
        areaFilter && areaFilter !== 'ALL'
          ? store.areaOverview.filter((r) => areaMatchesFilter(r.area, areaFilter))
          : store.areaOverview;

      const masterCategories = new Set(
        store.masterProdukItems.map((m) => m.kategori).filter(Boolean)
      );

      const payload: DashboardSummaryResponse = {
        generatedAt: store.generatedAt,
        isCached,
        botInfo: store.botInfo,
        areas: store.areas,
        sheetStatuses: store.sheetStatuses,
        areaOverview: store.areaOverview,
        mts2Summary: {
          totalRows: mts2Filtered.length,
          totalLastQty: round2(mts2TotalLastQty),
          zeroCount: mts2ZeroCount,
          negativeCount: mts2NegativeCount,
          unregisteredInMasterCount: mts2UnregFiltered,
          areas: store.mts2Areas,
          whTypes: store.mts2WhTypes,
        },
        pokSummary,
        pokLedgerCount: pokLedgerFiltered.length,
        imIpSummary,
        imSummary,
        tarikanSummary,
        out1Summary,
        coSummary,
        mmrSummary: {
          totalRows: mmrFiltered.length,
          totalQuantity: round2(mmrFiltered.reduce((acc, m) => acc + m.quantity, 0)),
          uniquePoCount: new Set(mmrFiltered.map((m) => m.poNo).filter(Boolean)).size,
          uniqueMmrCount: new Set(mmrFiltered.map((m) => m.mmrNo).filter(Boolean)).size,
        },
        masterProdukSummary: {
          totalSkus: store.masterProdukItems.length,
          categoriesCount: masterCategories.size,
          inMts2Count: store.masterProdukItems.filter((m) => m.hasSystemStock).length,
          mts2UnregisteredCount: store.mts2UnregisteredCount,
        },
        overviewInsights: buildOverviewInsights({
          areaOverview: filteredAreaOverview,
          pokSummary,
          imIpSummary,
          coSummary,
          tarikanSummary,
          mts2UnregisteredCount: mts2UnregFiltered,
          selectedArea: areaFilter,
        }),
        errors: store.errors,
      };

      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: `Gagal menyinkronkan workbook Google Sheets: ${(err as Error).message}`,
      });
    }
  });

  app.post('/api/sync', async (_req, res) => {
    try {
      const { store } = await getStore(true);
      res.json({
        ok: true,
        generatedAt: store.generatedAt,
        mts2Count: store.mts2Items.length,
        pokCount: store.pokItems.length,
        errors: store.errors,
      });
    } catch (err) {
      res.status(500).json({
        error: `Sinkronisasi gagal: ${(err as Error).message}`,
      });
    }
  });

  app.get('/api/mts2', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const whType = typeof req.query.whType === 'string' ? req.query.whType.trim() : 'ALL';
      const stockFilterRaw =
        typeof req.query.stockFilter === 'string' ? req.query.stockFilter.trim().toUpperCase() : 'ALL';
      const stockFilter: Mts2StockFilter =
        stockFilterRaw === 'POSITIVE' ||
        stockFilterRaw === 'ZERO' ||
        stockFilterRaw === 'NEGATIVE' ||
        stockFilterRaw === 'UNREGISTERED'
          ? stockFilterRaw
          : 'ALL';
      const sortByRaw = typeof req.query.sortBy === 'string' ? req.query.sortBy.trim().toUpperCase() : 'QTY_DESC';
      const sortBy: Mts2SortOption =
        sortByRaw === 'QTY_ASC' || sortByRaw === 'SKU_ASC' ? sortByRaw : 'QTY_DESC';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const limit = Math.min(Number(req.query.limit) || 250, 2000);

      const byArea = matchesAreaQuery(store.mts2Items, area, (i) => i.area);
      const list = filterMts2Items(byArea, {
        whType,
        stockFilter,
        search,
        sortBy,
        masterKodeSet: store.masterKodeSet,
      });

      res.json({
        total: list.length,
        totalQty: round2(list.reduce((acc, i) => acc + i.lastQty, 0)),
        areas: store.mts2Areas,
        whTypes: store.mts2WhTypes,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/pok', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const auditStatus =
        typeof req.query.auditStatus === 'string' ? req.query.auditStatus.trim() : 'HANGING';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 500, 2000);

      const areaFiltered = matchesAreaQuery(store.pokItems, area, (p) => p.cabang);
      const analysis = analyzePokData(areaFiltered);

      let list = areaFiltered;
      if (auditStatus === 'HANGING') {
        list = list.filter((p) => p.auditStatus !== 'clear');
      } else if (auditStatus && auditStatus !== 'ALL') {
        list = list.filter((p) => p.auditStatus === auditStatus);
      }

      if (search) {
        list = list.filter(
          (p) =>
            p.locator.toLowerCase().includes(search) ||
            p.searchKey.toLowerCase().includes(search) ||
            p.name.toLowerCase().includes(search) ||
            p.docNo.toLowerCase().includes(search) ||
            p.cabang.toLowerCase().includes(search) ||
            (p.linkedImIpRouteNo ?? '').toLowerCase().includes(search) ||
            (p.linkedImIpDriver ?? '').toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        analysis,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/pok-ledger', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 2000);

      let list = matchesAreaQuery(store.pokLedgerItems, area, (i) => i.cabang);
      if (search) {
        list = list.filter(
          (i) =>
            i.locator.toLowerCase().includes(search) ||
            i.searchKey.toLowerCase().includes(search) ||
            i.name.toLowerCase().includes(search) ||
            i.cabang.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        totalQty: round2(list.reduce((acc, i) => acc + i.lastQty, 0)),
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/im', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const kind = typeof req.query.kind === 'string' ? req.query.kind.trim().toLowerCase() : 'pengepokan';
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const routeStatus = typeof req.query.routeStatus === 'string' ? req.query.routeStatus.trim() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 1500);

      let list = kind === 'reguler' ? store.imItems : store.imIpItems;
      if (area && area !== 'ALL') {
        list = list.filter(
          (i) => areaMatchesFilter(i.branchTo, area) || areaMatchesFilter(i.branchFrom, area)
        );
      }
      const summaryBeforeStatus = summarizeInventoryMove(list);

      if (routeStatus && routeStatus !== 'ALL') {
        list = list.filter((i) =>
          routeStatus === 'Tanpa Route'
            ? i.routeStatus === '-' || !i.routeStatus
            : i.routeStatus.toLowerCase() === routeStatus.toLowerCase()
        );
      }
      if (search) {
        list = list.filter(
          (i) =>
            i.docNo.toLowerCase().includes(search) ||
            i.productValue.toLowerCase().includes(search) ||
            i.productName.toLowerCase().includes(search) ||
            i.locatorFrom.toLowerCase().includes(search) ||
            i.locatorTo.toLowerCase().includes(search) ||
            i.routeNo.toLowerCase().includes(search) ||
            i.routeDriver.toLowerCase().includes(search) ||
            i.routeVehicle.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        summary: summaryBeforeStatus,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/outstanding', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const source = typeof req.query.source === 'string' ? req.query.source.trim().toLowerCase() : 'tarikan';
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'ALL';
      const menu = typeof req.query.menu === 'string' ? req.query.menu.trim() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 2000);

      let list = source === 'out1' ? store.out1Docs : store.tarikanDocs;
      if (source === 'tarikan' && area && area !== 'ALL') {
        list = matchesAreaQuery(list, area, (d) => d.area);
      }
      const baseSummary = buildOutstandingSummary(list);

      if (status && status !== 'ALL') {
        list = list.filter((d) => d.status === status);
      }
      if (menu && menu !== 'ALL') {
        list = list.filter((d) => d.menu === menu);
      }
      if (search) {
        list = list.filter(
          (d) =>
            d.docNo.toLowerCase().includes(search) ||
            d.createdBy.toLowerCase().includes(search) ||
            d.menu.toLowerCase().includes(search) ||
            d.area.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        summary: baseSummary,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/co', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const stage = typeof req.query.stage === 'string' ? req.query.stage.trim().toUpperCase() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 1500);

      let list = matchesAreaQuery(store.coItems, area, (c) => c.areaNormalized);
      const summary = analyzeCoData(list);

      if (stage === 'PENDING_POD') list = list.filter((c) => !c.isPodComplete);
      else if (stage === 'SJ_COMPLETE') list = list.filter((c) => c.isSjComplete);
      else if (stage === 'POD_COMPLETE') list = list.filter((c) => c.isPodComplete);
      else if (stage === 'PENDING_FAKTUR') list = list.filter((c) => !c.isFakturReady);

      if (search) {
        list = list.filter(
          (c) =>
            c.salesOrder.toLowerCase().includes(search) ||
            c.suratJalan.toLowerCase().includes(search) ||
            c.businessPartner.toLowerCase().includes(search) ||
            c.kodeBarang.toLowerCase().includes(search) ||
            c.nama.toLowerCase().includes(search) ||
            c.pic.toLowerCase().includes(search) ||
            c.poNo.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        summary,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/mmr', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const area = typeof req.query.area === 'string' ? req.query.area.trim() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 1500);

      let list = matchesAreaQuery(store.mmrItems, area, (m) => m.areaNormalized);
      if (search) {
        list = list.filter(
          (m) =>
            m.mmrNo.toLowerCase().includes(search) ||
            m.poNo.toLowerCase().includes(search) ||
            m.businessPartner.toLowerCase().includes(search) ||
            m.product.toLowerCase().includes(search) ||
            m.locator.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        totalQuantity: round2(list.reduce((acc, m) => acc + m.quantity, 0)),
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/master-produk', async (req, res) => {
    try {
      const { store } = await getStore(false);
      const kategori = typeof req.query.kategori === 'string' ? req.query.kategori.trim() : 'ALL';
      const stockPresence = typeof req.query.stockPresence === 'string' ? req.query.stockPresence.trim() : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const limit = Math.min(Number(req.query.limit) || 300, 2000);

      const categories = Array.from(
        new Set(store.masterProdukItems.map((m) => m.kategori).filter(Boolean))
      ).sort();

      let list = store.masterProdukItems;
      if (kategori && kategori !== 'ALL') {
        list = list.filter((m) => m.kategori === kategori);
      }
      if (stockPresence === 'IN_MTS2') {
        list = list.filter((m) => m.hasSystemStock);
      } else if (stockPresence === 'NOT_IN_MTS2') {
        list = list.filter((m) => !m.hasSystemStock);
      }
      if (search) {
        list = list.filter(
          (m) =>
            m.kodeProduk.toLowerCase().includes(search) ||
            m.namaProduk.toLowerCase().includes(search) ||
            m.kategori.toLowerCase().includes(search)
        );
      }

      res.json({
        total: list.length,
        categories,
        items: list.slice(0, limit),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY belum terkonfigurasi. Silakan periksa API key di panel Settings > Secrets.',
        });
        return;
      }

      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const areaScope =
        typeof req.body?.area === 'string' ? req.body.area.trim() : 'ALL';
      const historyRaw = Array.isArray(req.body?.history) ? req.body.history : [];

      if (!question) {
        res.status(400).json({ error: 'Pertanyaan analisis tidak boleh kosong.' });
        return;
      }

      const { store } = await getStore(false);

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = [
        'Anda adalah Analis Operasional & Inventori ERP StockWatch yang mengolah seluruh data dari satu workbook Google Sheets terpusat.',
        `Sheet aktif di workbook: Info, MTS2 (${store.mts2Items.length} baris), Data (${store.pokLedgerItems.length} baris ledger), Update MTS POK (${store.pokItems.length} baris), IM_IP (${store.imIpItems.length} baris), IM (${store.imItems.length} baris), Tarikan (${store.tarikanDocs.length} dokumen), OUT1 (${store.out1Docs.length} dokumen), CO (${store.coItems.length} baris), MMR_iDempiere (${store.mmrItems.length} baris), dan Master_Produk (${store.masterProdukItems.length} SKU).`,
        `Konteks filter Area aktif saat ini: ${areaScope === 'ALL' ? 'Semua Area' : areaScope}.`,
        `Info Update Terbaru: ${store.botInfo.lastUpdated || '-'} · Periode MTS2: ${store.botInfo.mts2Period || '-'} · Rentang CO: ${store.botInfo.coDateRange || '-'}.`,
        'Aturan penting:',
        '1. Selalu gunakan tool yang tersedia (query_area_overview, query_mts2, query_pok, query_pok_ledger, query_inventory_move, query_outstanding, query_co, query_mmr, query_master_produk) untuk mengambil data aktual sebelum menjawab. Jangan pernah mengarang angka atau SKU.',
        '2. Jika pengguna bertanya tentang stok POK menggantung, manfaatkan juga kolom linkedImIpRouteNo / linkedImIpDriver hasil cross-reference antara Update MTS POK dan IM_IP.',
        '3. Jawab dalam Bahasa Indonesia yang ringkas, terstruktur (poin bernomor / bullet), sebutkan angka konkret, temuan lintas sheet, serta saran tindak lanjut operasional. Tabel hasil dari tool yang dipanggil akan otomatis ditampilkan di bawah jawaban Anda.',
      ].join('\n');

      const contents: Content[] = [];
      for (const h of historyRaw.slice(-6)) {
        if (
          h &&
          typeof h.text === 'string' &&
          h.text.trim() &&
          (h.role === 'user' || h.role === 'assistant')
        ) {
          contents.push({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.text.trim() }],
          });
        }
      }
      contents.push({
        role: 'user',
        parts: [
          {
            text:
              areaScope !== 'ALL'
                ? `[Filter Area Aktif: ${areaScope}] ${question}`
                : question,
          },
        ],
      });

      const datasets: AiResultDataset[] = [];
      const toolsUsed: string[] = [];
      let finalAnswer = '';

      const isTransientAiError = (err: unknown): boolean => {
        const text = (err as Error)?.message || String(err);
        return (
          text.includes('503') ||
          text.includes('UNAVAILABLE') ||
          text.includes('429') ||
          text.includes('RESOURCE_EXHAUSTED')
        );
      };

      const callModelWithRetry = async () => {
        const delays = [1200, 2400];
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          try {
            return await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents,
              config: {
                systemInstruction,
                tools: [{ functionDeclarations: AI_TOOL_DECLARATIONS }],
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            });
          } catch (err) {
            if (attempt < delays.length && isTransientAiError(err)) {
              await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
              continue;
            }
            throw err;
          }
        }
        throw new Error('Gagal memanggil model AI.');
      };

      for (let step = 0; step < 5; step++) {
        const response = await callModelWithRetry();

        const modelContent = response.candidates?.[0]?.content;
        const functionCalls = response.functionCalls;

        if (functionCalls && functionCalls.length > 0 && modelContent) {
          contents.push(modelContent);
          const responseParts: Part[] = [];

          for (let i = 0; i < functionCalls.length; i++) {
            const call = functionCalls[i];
            const toolName = call.name ?? '';
            if (!toolsUsed.includes(toolName)) toolsUsed.push(toolName);

            const { responsePayload, dataset } = executeAiToolCall(
              store,
              toolName,
              (call.args as Record<string, unknown>) ?? {},
              step * 10 + i
            );

            if (dataset) {
              datasets.push(dataset);
            }

            responseParts.push({
              functionResponse: {
                id: call.id,
                name: toolName,
                response: { result: responsePayload },
              },
            });
          }

          contents.push({
            role: 'user',
            parts: responseParts,
          });
          continue;
        }

        finalAnswer = (response.text ?? '').trim();
        break;
      }

      if (!finalAnswer) {
        finalAnswer =
          datasets.length > 0
            ? 'Data yang Anda minta telah berhasil ditarik dari workbook Google Sheets dan ditampilkan pada tabel di bawah ini.'
            : 'Tidak ada ringkasan teks yang dihasilkan untuk pertanyaan tersebut. Coba perjelas filter area, sheet, atau kata kunci yang dicari.';
      }

      const payload: AiAnalyzeResponse = {
        answer: finalAnswer,
        datasets,
        toolsUsed,
      };
      res.json(payload);
    } catch (err) {
      const msg = (err as Error)?.message || String(err);
      if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
        res.status(503).json({
          error:
            'Layanan model AI sedang mengalami lonjakan trafik sementara (503). Silakan klik tombol Analisis lagi dalam beberapa detik.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Batas permintaan AI sementara tercapai (429). Silakan tunggu sebentar lalu coba kembali.',
        });
        return;
      }
      res.status(500).json({
        error: `Gagal memproses analisis AI: ${msg}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StockWatch ERP Monitor running on http://localhost:${PORT}`);
    getStore(false).catch((err) => {
      console.error('Background warm-up failed:', err);
    });
  });
}

startServer();
