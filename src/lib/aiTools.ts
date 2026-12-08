import { Type, type FunctionDeclaration } from '@google/genai';
import { filterMts2Items, type Mts2StockFilter } from './formatters';
import { areaMatchesFilter } from './sheetConfig';
import {
  analyzeCoData,
  analyzePokData,
  buildOutstandingSummary,
  summarizeInventoryMove,
} from './sheetParser';
import type {
  AiResultDataset,
  AreaOverviewRow,
  BotInfo,
  CoItem,
  InventoryMoveItem,
  MasterProdukItem,
  MmrItem,
  Mts2Item,
  OutstandingDoc,
  PokItem,
  PokLedgerItem,
} from './types';

export interface AiQueryableStore {
  botInfo: BotInfo;
  areaOverview: AreaOverviewRow[];
  mts2Items: Mts2Item[];
  pokItems: PokItem[];
  pokLedgerItems: PokLedgerItem[];
  imIpItems: InventoryMoveItem[];
  imItems: InventoryMoveItem[];
  tarikanDocs: OutstandingDoc[];
  out1Docs: OutstandingDoc[];
  coItems: CoItem[];
  mmrItems: MmrItem[];
  masterProdukItems: MasterProdukItem[];
  masterKodeSet: Set<string>;
}

export const AI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'query_area_overview',
    description:
      'Mengambil ringkasan lintas sheet per area/cabang (jumlah SKU & total stok MTS2, baris POK menggantung & tanpa dokumen, jumlah baris IM_IP & IM reguler, dokumen Tarikan outstanding, dan baris Surat Jalan CO).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: {
          type: Type.STRING,
          description: 'Filter nama area (misal: Jakarta, Karawang, Surabaya) atau ALL untuk semua area.',
        },
      },
    },
  },
  {
    name: 'query_mts2',
    description:
      'Menarik daftar stok sistem dari sheet MTS2 dengan filter area, WH Type, status stok (POSITIVE, ZERO, NEGATIVE, UNREGISTERED terhadap Master_Produk), atau pencarian SKU/Nama/Locator.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: { type: Type.STRING, description: 'Nama area atau ALL.' },
        whType: { type: Type.STRING, description: 'WH Type (misal 10-FG, 21-RM ACC) atau ALL.' },
        stockFilter: {
          type: Type.STRING,
          description: 'ALL, POSITIVE, ZERO, NEGATIVE, atau UNREGISTERED (SKU MTS2 yang belum ada di Master_Produk).',
        },
        search: { type: Type.STRING, description: 'Kata kunci Search Key, Name, atau Locator.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_pok',
    description:
      'Menarik dan menganalisis data transit POK dari sheet Update MTS POK (termasuk aging hari, selisih Last vs Move Qty, dan link Route/Driver dari IM_IP).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: { type: Type.STRING, description: 'Filter cabang/area atau ALL.' },
        auditStatus: {
          type: Type.STRING,
          description: 'ALL, HANGING, tanpa_dokumen, selisih_parsial, siap_terima, atau clear.',
        },
        minAgingDays: { type: Type.NUMBER, description: 'Filter minimal umur transit dalam hari.' },
        search: { type: Type.STRING, description: 'Kata kunci Search Key, nama barang, locator, atau No Document.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_pok_ledger',
    description:
      'Menarik rincian pergerakan stok dari sheet Data (Material Transaction Summary / Ledger POK).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: { type: Type.STRING, description: 'Filter area inferred dari locator atau ALL.' },
        search: { type: Type.STRING, description: 'Kata kunci locator, Search Key, atau nama barang.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_inventory_move',
    description:
      'Menarik data perpindahan barang dari sheet IM_IP (Inventory Move Pengepokan lengkap dengan Route, Kendaraan, Driver) atau sheet IM (Inventory Move reguler).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: 'pengepokan (IM_IP), reguler (IM), atau ALL.' },
        area: { type: Type.STRING, description: 'Filter Branch From atau Branch To atau ALL.' },
        routeStatus: { type: Type.STRING, description: 'Filter Route Status atau ALL.' },
        search: { type: Type.STRING, description: 'Kata kunci Document No, Product Value, Product Name, Route No, atau Driver.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_outstanding',
    description:
      'Menarik dokumen outstanding ERP dari sheet Tarikan (memiliki Area & terfilter) atau OUT1 (seluruh 10 menu ERP: Sales Order, Shipment, PR, PO, Production, IM, dll).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        source: { type: Type.STRING, description: 'tarikan, out1, atau ALL.' },
        area: { type: Type.STRING, description: 'Filter area (berlaku untuk source tarikan) atau ALL.' },
        menu: { type: Type.STRING, description: 'Filter nama menu ERP (misal Sales Order, Inventory Move, Material Receipt) atau ALL.' },
        status: { type: Type.STRING, description: 'Draft, In Progress, atau ALL.' },
        search: { type: Type.STRING, description: 'Kata kunci No. Dokumen atau Created By.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_co',
    description:
      'Menarik data monitoring Surat Jalan & Customer Order dari sheet CO (status SJ Draft/InProgress/Complete, Route, E-POD, POD, Faktur, Volume).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: { type: Type.STRING, description: 'Filter area (misal Jakarta, Semarang) atau ALL.' },
        stage: {
          type: Type.STRING,
          description: 'ALL, PENDING_POD (belum POD), SJ_COMPLETE, POD_COMPLETE, atau PENDING_FAKTUR.',
        },
        search: { type: Type.STRING, description: 'Kata kunci Sales Order, Surat Jalan, Business Partner, Kode Barang, atau PIC.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_mmr',
    description:
      'Menarik data Material Receipt / penerimaan barang dari sheet MMR_iDempiere.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        area: { type: Type.STRING, description: 'Filter area atau ALL.' },
        search: { type: Type.STRING, description: 'Kata kunci MMR No, PO No, Business Partner, atau Product.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
  {
    name: 'query_master_produk',
    description:
      'Menarik data referensi SKU dan RPH cabang dari sheet Master_Produk, termasuk apakah SKU terdeteksi memiliki stok di MTS2.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kategori: { type: Type.STRING, description: 'Filter kategori produk atau ALL.' },
        inMts2Only: { type: Type.BOOLEAN, description: 'True untuk hanya SKU yang ada di MTS2; false untuk semua.' },
        search: { type: Type.STRING, description: 'Kata kunci Kode Produk atau Nama Produk.' },
        limit: { type: Type.NUMBER, description: 'Maksimal baris (default 30, maks 100).' },
      },
    },
  },
];

export function executeAiToolCall(
  store: AiQueryableStore,
  toolName: string,
  args: Record<string, unknown>,
  seqIndex: number
): { responsePayload: unknown; dataset?: AiResultDataset } {
  const clampLimit = (val: unknown, def = 30, max = 100) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return def;
    return Math.min(Math.floor(n), max);
  };

  if (toolName === 'query_area_overview') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const list =
      area && area.toUpperCase() !== 'ALL'
        ? store.areaOverview.filter((r) => areaMatchesFilter(r.area, area))
        : store.areaOverview;

    return {
      responsePayload: {
        botInfo: store.botInfo,
        areaCount: list.length,
        areas: list,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title:
          area && area.toUpperCase() !== 'ALL'
            ? `Ringkasan Area — ${area}`
            : `Ringkasan Lintas Sheet (${list.length} Area)`,
        subtitle: 'Agregasi MTS2, Update MTS POK, IM_IP, IM, Tarikan, dan CO per area',
        kind: 'area_overview',
        totalMatched: list.length,
        rows: list.map((r) => ({ ...r })),
      },
    };
  }

  if (toolName === 'query_mts2') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const whType = typeof args.whType === 'string' ? args.whType.trim() : 'ALL';
    const stockFilterRaw =
      typeof args.stockFilter === 'string' ? args.stockFilter.trim().toUpperCase() : 'ALL';
    const stockFilter: Mts2StockFilter =
      stockFilterRaw === 'POSITIVE' ||
      stockFilterRaw === 'ZERO' ||
      stockFilterRaw === 'NEGATIVE' ||
      stockFilterRaw === 'UNREGISTERED'
        ? stockFilterRaw
        : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim() : '';
    const limit = clampLimit(args.limit, 30, 100);

    const byArea =
      area && area.toUpperCase() !== 'ALL'
        ? store.mts2Items.filter((i) => areaMatchesFilter(i.area, area))
        : store.mts2Items;

    const filtered = filterMts2Items(byArea, {
      whType,
      stockFilter,
      search,
      sortBy: stockFilter === 'NEGATIVE' ? 'QTY_ASC' : 'QTY_DESC',
      masterKodeSet: store.masterKodeSet,
    });

    const sliced = filtered.slice(0, limit);
    const totalLastQty = filtered.reduce((acc, i) => acc + i.lastQty, 0);

    return {
      responsePayload: {
        totalMatched: filtered.length,
        totalLastQty,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Data Stok Sistem MTS2 (${filtered.length} SKU cocok)`,
        subtitle: `Filter: Area=${area}, WH Type=${whType}, Stok=${stockFilter}`,
        kind: 'mts2',
        totalMatched: filtered.length,
        rows: sliced.map((i) => ({
          area: i.area,
          whType: i.whType,
          locator: i.locator,
          searchKey: i.searchKey,
          name: i.name,
          uom: i.uom,
          startQty: i.startQty,
          prodPlus: i.prodPlus,
          shipExtMinus: i.shipExtMinus,
          lastQty: i.lastQty,
        })),
      },
    };
  }

  if (toolName === 'query_pok') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const auditStatus =
      typeof args.auditStatus === 'string' ? args.auditStatus.trim() : 'HANGING';
    const minAgingDays =
      typeof args.minAgingDays === 'number' && Number.isFinite(args.minAgingDays)
        ? args.minAgingDays
        : 0;
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    const areaList =
      area && area.toUpperCase() !== 'ALL'
        ? store.pokItems.filter((p) => areaMatchesFilter(p.cabang, area))
        : store.pokItems;
    const analysis = analyzePokData(areaList);

    let list = areaList;
    if (auditStatus === 'HANGING') {
      list = list.filter((p) => p.auditStatus !== 'clear');
    } else if (auditStatus && auditStatus.toUpperCase() !== 'ALL') {
      list = list.filter((p) => p.auditStatus === auditStatus);
    }

    if (minAgingDays > 0) {
      list = list.filter((p) => (p.agingDays ?? -1) >= minAgingDays);
    }

    if (search) {
      list = list.filter(
        (p) =>
          p.locator.toLowerCase().includes(search) ||
          p.searchKey.toLowerCase().includes(search) ||
          p.name.toLowerCase().includes(search) ||
          p.docNo.toLowerCase().includes(search)
      );
    }

    list = [...list].sort(
      (a, b) => Math.abs(b.selisih) - Math.abs(a.selisih) || (b.agingDays ?? 0) - (a.agingDays ?? 0)
    );
    const sliced = list.slice(0, limit);

    return {
      responsePayload: {
        analysis,
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Data Update MTS POK (${list.length} baris cocok)`,
        subtitle: `Area: ${area} · Status: ${auditStatus}`,
        kind: 'pok',
        totalMatched: list.length,
        rows: sliced.map((p) => ({
          cabang: p.cabang,
          locator: p.locator,
          searchKey: p.searchKey,
          name: p.name,
          lastQty: p.lastQty,
          moveQty: p.moveQty,
          selisih: p.selisih,
          docNo: p.docNo,
          linkedImIpRouteNo: p.linkedImIpRouteNo || '-',
          linkedImIpDriver: p.linkedImIpDriver || '-',
          movementDate: p.movementDate || '-',
          agingDays: p.agingDays,
          auditStatus: p.auditStatus,
        })),
      },
    };
  }

  if (toolName === 'query_pok_ledger') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let list = store.pokLedgerItems;
    if (area && area.toUpperCase() !== 'ALL') {
      list = list.filter((i) => areaMatchesFilter(i.cabang, area));
    }
    if (search) {
      list = list.filter(
        (i) =>
          i.locator.toLowerCase().includes(search) ||
          i.searchKey.toLowerCase().includes(search) ||
          i.name.toLowerCase().includes(search)
      );
    }

    const sliced = list.slice(0, limit);
    return {
      responsePayload: {
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Ledger Sheet Data POK (${list.length} baris cocok)`,
        subtitle: `Material Transaction Summary · Area=${area}`,
        kind: 'pok_ledger',
        totalMatched: list.length,
        rows: sliced.map((i) => ({ ...i })),
      },
    };
  }

  if (toolName === 'query_inventory_move') {
    const kind = typeof args.kind === 'string' ? args.kind.trim().toLowerCase() : 'all';
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const routeStatus = typeof args.routeStatus === 'string' ? args.routeStatus.trim() : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let list =
      kind === 'pengepokan'
        ? store.imIpItems
        : kind === 'reguler'
          ? store.imItems
          : [...store.imIpItems, ...store.imItems];

    if (area && area.toUpperCase() !== 'ALL') {
      list = list.filter(
        (i) => areaMatchesFilter(i.branchTo, area) || areaMatchesFilter(i.branchFrom, area)
      );
    }
    if (routeStatus && routeStatus.toUpperCase() !== 'ALL') {
      list = list.filter((i) => i.routeStatus.toLowerCase() === routeStatus.toLowerCase());
    }
    if (search) {
      list = list.filter(
        (i) =>
          i.docNo.toLowerCase().includes(search) ||
          i.productValue.toLowerCase().includes(search) ||
          i.productName.toLowerCase().includes(search) ||
          i.routeNo.toLowerCase().includes(search) ||
          i.routeDriver.toLowerCase().includes(search)
      );
    }

    const summary = summarizeInventoryMove(list);
    const sliced = list.slice(0, limit);

    return {
      responsePayload: {
        summary,
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Inventory Move (${list.length} baris cocok)`,
        subtitle: `Jenis=${kind} · Area=${area}`,
        kind: 'inventory_move',
        totalMatched: list.length,
        rows: sliced.map((i) => ({
          kind: i.kind,
          branchFrom: i.branchFrom,
          branchTo: i.branchTo,
          movementDate: i.movementDate,
          docNo: i.docNo,
          docStatus: i.docStatus,
          productValue: i.productValue,
          productName: i.productName,
          uom: i.uom,
          movementQty: i.movementQty,
          totalWeightKg: i.totalWeightKg,
          routeNo: i.routeNo,
          routeDriver: i.routeDriver,
          routeStatus: i.routeStatus,
        })),
      },
    };
  }

  if (toolName === 'query_outstanding') {
    const source = typeof args.source === 'string' ? args.source.trim().toLowerCase() : 'tarikan';
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const menu = typeof args.menu === 'string' ? args.menu.trim() : 'ALL';
    const status = typeof args.status === 'string' ? args.status.trim() : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let docs =
      source === 'out1'
        ? store.out1Docs
        : source === 'all'
          ? [...store.tarikanDocs, ...store.out1Docs]
          : store.tarikanDocs;

    if (area && area.toUpperCase() !== 'ALL') {
      docs = docs.filter((d) => areaMatchesFilter(d.area, area));
    }
    if (menu && menu.toUpperCase() !== 'ALL') {
      docs = docs.filter((d) => d.menu.toLowerCase() === menu.toLowerCase());
    }
    if (status && status.toUpperCase() !== 'ALL') {
      docs = docs.filter((d) => d.status.toLowerCase() === status.toLowerCase());
    }
    if (search) {
      docs = docs.filter(
        (d) =>
          d.docNo.toLowerCase().includes(search) ||
          d.createdBy.toLowerCase().includes(search) ||
          d.menu.toLowerCase().includes(search)
      );
    }

    const summary = buildOutstandingSummary(docs);
    const sliced = docs.slice(0, limit);

    return {
      responsePayload: {
        summary,
        totalMatched: docs.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Dokumen Outstanding (${docs.length} dokumen cocok)`,
        subtitle: `Sumber=${source.toUpperCase()} · Area=${area} · Menu=${menu}`,
        kind: 'outstanding',
        totalMatched: docs.length,
        rows: sliced.map((d) => ({ ...d })),
      },
    };
  }

  if (toolName === 'query_co') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const stage = typeof args.stage === 'string' ? args.stage.trim().toUpperCase() : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let list = store.coItems;
    if (area && area.toUpperCase() !== 'ALL') {
      list = list.filter((c) => areaMatchesFilter(c.areaNormalized, area));
    }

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
          c.pic.toLowerCase().includes(search)
      );
    }

    const sliced = list.slice(0, limit);
    return {
      responsePayload: {
        summary,
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Monitoring Surat Jalan CO (${list.length} baris cocok)`,
        subtitle: `Area=${area} · Tahap=${stage}`,
        kind: 'co',
        totalMatched: list.length,
        rows: sliced.map((c) => ({
          areaNormalized: c.areaNormalized,
          salesOrder: c.salesOrder,
          suratJalan: c.suratJalan,
          sjDate: c.sjDate,
          businessPartner: c.businessPartner,
          kodeBarang: c.kodeBarang,
          nama: c.nama,
          totalVolume: c.totalVolume,
          sjComplete: c.sjComplete || '-',
          ePod: c.ePod || '-',
          pod: c.pod || '-',
          faktur: c.faktur || '-',
        })),
      },
    };
  }

  if (toolName === 'query_mmr') {
    const area = typeof args.area === 'string' ? args.area.trim() : 'ALL';
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let list = store.mmrItems;
    if (area && area.toUpperCase() !== 'ALL') {
      list = list.filter((m) => areaMatchesFilter(m.areaNormalized, area));
    }
    if (search) {
      list = list.filter(
        (m) =>
          m.mmrNo.toLowerCase().includes(search) ||
          m.poNo.toLowerCase().includes(search) ||
          m.businessPartner.toLowerCase().includes(search) ||
          m.product.toLowerCase().includes(search)
      );
    }

    const sliced = list.slice(0, limit);
    return {
      responsePayload: {
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Penerimaan MMR_iDempiere (${list.length} baris cocok)`,
        subtitle: `Area=${area}`,
        kind: 'mmr',
        totalMatched: list.length,
        rows: sliced.map((m) => ({ ...m })),
      },
    };
  }

  if (toolName === 'query_master_produk') {
    const kategori = typeof args.kategori === 'string' ? args.kategori.trim() : 'ALL';
    const inMts2Only = Boolean(args.inMts2Only);
    const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : '';
    const limit = clampLimit(args.limit, 30, 100);

    let list = store.masterProdukItems;
    if (kategori && kategori.toUpperCase() !== 'ALL') {
      list = list.filter((m) => m.kategori.toLowerCase() === kategori.toLowerCase());
    }
    if (inMts2Only) {
      list = list.filter((m) => m.hasSystemStock);
    }
    if (search) {
      list = list.filter(
        (m) =>
          m.kodeProduk.toLowerCase().includes(search) ||
          m.namaProduk.toLowerCase().includes(search)
      );
    }

    const sliced = list.slice(0, limit);
    return {
      responsePayload: {
        totalMatched: list.length,
        returnedRows: sliced.length,
        rows: sliced,
      },
      dataset: {
        id: `ds-${seqIndex}`,
        title: `Master Produk (${list.length} SKU cocok)`,
        subtitle: `Kategori=${kategori}${inMts2Only ? ' · Hanya yang ada di MTS2' : ''}`,
        kind: 'master_produk',
        totalMatched: list.length,
        rows: sliced.map((m) => ({
          kodeProduk: m.kodeProduk,
          namaProduk: m.namaProduk,
          satuan: m.satuan,
          kategori: m.kategori,
          hasSystemStock: m.hasSystemStock,
          rphJkt: m.rphJkt,
          rphSby: m.rphSby,
          rphSmg: m.rphSmg,
        })),
      },
    };
  }

  return { responsePayload: { error: `Unknown tool: ${toolName}` } };
}
