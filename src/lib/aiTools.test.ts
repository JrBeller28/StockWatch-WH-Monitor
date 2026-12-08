import assert from 'node:assert/strict';
import test from 'node:test';
import { executeAiToolCall, type AiQueryableStore } from './aiTools';

const MOCK_STORE: AiQueryableStore = {
  botInfo: {
    lastUpdated: '2026-12-08 09:06:37 WIB',
    totalRows: 508,
    totalCols: 25,
    sourceLabel: 'IM_IP',
    mts2PulledAt: '2026-12-07 05:11:24',
    mts2Period: '07 Dec 2026',
    mts2TotalRows: 2,
    dataLedgerDate: '2025-07-01',
    dataLedgerPulledAt: '2026-12-08 02:04:18',
    dataLedgerTotalRows: 1,
    tarikanPulledAt: '2026-12-08',
    tarikanTotalRows: 1,
    out1TotalRows: 1,
    pokTotalRows: 1,
    imIpPulledAt: '2026-12-08',
    imIpTotalRows: 1,
    imPulledAt: '2026-12-08',
    imTotalRows: 1,
    coDateRange: '2026-03-13',
    coTotalRows: 1,
    mmrParamRange: '01-Dec-2026 - 07-Dec-2026',
    mmrTotalRows: 1,
    masterProdukTotalRows: 1,
  },
  areaOverview: [
    {
      area: 'Jakarta',
      mts2SkuCount: 2,
      mts2TotalQty: 50,
      mts2ZeroCount: 0,
      mts2NegativeCount: 0,
      pokHangingCount: 1,
      pokNoDocCount: 1,
      pokTotalQty: 12,
      imIpCount: 1,
      imRegulerCount: 0,
      tarikanDocsCount: 1,
      coRowsCount: 1,
      coPendingPodCount: 1,
    },
  ],
  mts2Items: [
    {
      id: '1',
      whGroup: 'GS',
      whType: '10-FG',
      area: 'Jakarta',
      locator: 'AMT-JKT',
      parentGroup: 'ATAP',
      classification: 'SKU',
      searchKey: 'SKU-01',
      name: 'Atap Galvalum',
      uom: 'LBR',
      startQty: 40,
      mrExternal: 0,
      mrInternal: 0,
      crPlus: 0,
      matToPlus: 0,
      prodPlus: 10,
      shipExtMinus: 0,
      shipIntMinus: 0,
      vendRetMinus: 0,
      matFromMinus: 0,
      pMinus: 0,
      adjPlus: 0,
      internalUse: 0,
      lastQty: 50,
    },
  ],
  pokItems: [
    {
      id: 'p1',
      cabang: 'Jakarta',
      locator: 'AMT-JKT - POK',
      searchKey: 'SKU-01',
      name: 'Atap Galvalum',
      uom: 'LBR',
      startQty: 0,
      mr: 0,
      crPlus: 0,
      matToPlus: 12,
      prodPlus: 0,
      shipMinus: 0,
      vendRetMinus: 0,
      matFromMinus: 0,
      pMinus: 0,
      adjPlus: 0,
      lastQty: 12,
      moveQty: 0,
      selisih: 12,
      docNo: 'Tidak Ditemukan',
      movementDate: '2026-11-20',
      agingDays: 17,
      auditStatus: 'tanpa_dokumen',
    },
  ],
  pokLedgerItems: [],
  imIpItems: [],
  imItems: [],
  tarikanDocs: [
    {
      id: 't1',
      source: 'tarikan',
      menu: 'Inventory Move',
      status: 'In Progress',
      createdBy: 'Andi',
      docNo: 'IM-01',
      docDate: '2026-12-07',
      area: 'Jakarta',
    },
  ],
  out1Docs: [
    {
      id: 'o1',
      source: 'out1',
      menu: 'Sales Order',
      status: 'Draft',
      createdBy: 'Siti',
      docNo: 'SO-01',
      docDate: '2026-12-07',
      area: 'Semua Area',
    },
  ],
  coItems: [
    {
      id: 'c1',
      area: '01-Jakarta',
      areaNormalized: 'Jakarta',
      marketingGroup: 'PROJECT',
      locator: 'AMT-JKT',
      soDate: '2026-03-10',
      promisedDate: '2026-03-12',
      salesOrder: 'SO-1',
      businessPartner: 'PT ABC',
      poNo: 'PO-1',
      sjDate: '2026-03-13',
      suratJalan: 'SJ-1',
      pic: 'Doni',
      category: 'ATAP',
      type: 'GENTENG',
      kodeBarang: 'SKU-01',
      nama: 'Atap Galvalum',
      volume: 10,
      sjDraft: '1',
      sjInProgress: '0',
      routeDraft: '0',
      routeComplete: '0',
      sjComplete: '0',
      ePod: '0',
      pod: '0',
      totalVolume: 10,
      faktur: '',
      shipmentLocation: 'JKT',
      isSjComplete: false,
      isPodComplete: false,
      isFakturReady: false,
    },
  ],
  mmrItems: [],
  masterProdukItems: [
    {
      id: 'mp1',
      kodeProduk: 'SKU-01',
      namaProduk: 'Atap Galvalum',
      satuan: 'LBR',
      kategori: 'ATAP',
      rphJkt: 10,
      rphKrw: 0,
      rphSmg: 0,
      rphSby: 0,
      rphJbr: 0,
      rphPtk: 0,
      rphBjm: 0,
      rphPkb: 0,
      rphMdn: 0,
      rphPlb: 0,
      rphMks: 0,
      hasSystemStock: true,
    },
  ],
  masterKodeSet: new Set(['SKU-01']),
};

test('AI tools query area overview, mts2, pok, outstanding, and co accurately', () => {
  const areaRes = executeAiToolCall(MOCK_STORE, 'query_area_overview', { area: 'Jakarta' }, 0);
  assert.equal(areaRes.dataset?.kind, 'area_overview');
  assert.equal(areaRes.dataset?.totalMatched, 1);

  const mtsRes = executeAiToolCall(MOCK_STORE, 'query_mts2', { area: 'Jakarta', stockFilter: 'POSITIVE' }, 1);
  assert.equal(mtsRes.dataset?.kind, 'mts2');
  assert.equal(mtsRes.dataset?.totalMatched, 1);

  const pokRes = executeAiToolCall(MOCK_STORE, 'query_pok', { auditStatus: 'tanpa_dokumen' }, 2);
  assert.equal(pokRes.dataset?.kind, 'pok');
  assert.equal(pokRes.dataset?.totalMatched, 1);

  const out1Res = executeAiToolCall(MOCK_STORE, 'query_outstanding', { source: 'out1' }, 3);
  assert.equal(out1Res.dataset?.kind, 'outstanding');
  assert.equal(out1Res.dataset?.rows[0].docNo, 'SO-01');

  const coRes = executeAiToolCall(MOCK_STORE, 'query_co', { stage: 'PENDING_POD' }, 4);
  assert.equal(coRes.dataset?.kind, 'co');
  assert.equal(coRes.dataset?.totalMatched, 1);
});
