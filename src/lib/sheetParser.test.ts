import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeCoData,
  analyzePokData,
  buildAreaOverview,
  extractPubHtmlTabs,
  linkPokWithImIp,
  parseBotInfoCsv,
  parseCoCsv,
  parseInventoryMoveCsv,
  parseMasterProdukCsv,
  parseMmrCsv,
  parseMts2Csv,
  parseOutstandingCsv,
  parsePokCsv,
  parsePokDataLedgerCsv,
  parseSmartNumber,
} from './sheetParser';

test('parseSmartNumber parses Indonesian, US, and error values', () => {
  assert.equal(parseSmartNumber('1,199.00'), 1199);
  assert.equal(parseSmartNumber('1.234,56'), 1234.56);
  assert.equal(parseSmartNumber('180,75'), 180.75);
  assert.equal(parseSmartNumber('#N/A'), 0);
  assert.equal(parseSmartNumber('-'), 0);
});

test('extractPubHtmlTabs discovers tab names and gids', () => {
  const html = `
    items.push({name: "Info", pageUrl: "...", gid: "1342351901"});
    items.push({name: "MTS2", pageUrl: "...", gid: "263347272"});
    items.push({name: "Update MTS POK", pageUrl: "...", gid: "32687697"});
  `;
  const tabs = extractPubHtmlTabs(html);
  assert.deepEqual(tabs, {
    Info: '1342351901',
    MTS2: '263347272',
    'Update MTS POK': '32687697',
  });
});

test('parseBotInfoCsv reads dynamic Info labels (IM_IP / OUT1)', () => {
  const csv = [
    'Last Updated (IM_IP),2026-12-08 09:06:37 WIB',
    'Total Rows (IM_IP),508',
    'Total Cols (IM_IP),25',
    'Source,Inventory Move In Progress 2026-12-08',
  ].join('\n');

  const info = parseBotInfoCsv(csv);
  assert.equal(info.lastUpdated, '2026-12-08 09:06:37 WIB');
  assert.equal(info.totalRows, 508);
  assert.equal(info.totalCols, 25);
  assert.equal(info.sourceLabel, 'Inventory Move In Progress 2026-12-08');
});

test('parseMts2Csv parses items, period, pulledAt, and skips Grand Total', () => {
  const csv = [
    'Title,,,,,,,,,,,,,,,,,,,,,,,',
    'Periode :,07 Dec 2026   s/d   07 Dec 2026,,,,,,,,,,,,,,,,,,,,,,',
    'WH Group,WH Type,Terakhir Ditarik: 2026-12-07 05:11:24,Area,Locator,Parent Group,Classification,Search Key,Name,UOM,Start Qty,MR External,MR Internal,CR+,MatTO+,Prod+,Ship Ext-,Ship Int-,VendRet-,MatFrom-,P-,Adj+,Internal Use,Last Qty',
    'GOODSTOCK,10-FG,,Jakarta,AMT-JKT-01,ATAP,SKU,SKU-001,Produk A,LBR,100,10,0,0,0,50,20,0,0,0,0,0,0,140',
    'Grand Total,,,,,,,,,,,,,,,,,,,,,,,140',
  ].join('\n');

  const parsed = parseMts2Csv(csv);
  assert.equal(parsed.period, '07 Dec 2026   s/d   07 Dec 2026');
  assert.equal(parsed.pulledAt, '2026-12-07 05:11:24');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].area, 'Jakarta');
  assert.equal(parsed.items[0].lastQty, 140);
});

test('parsePokDataLedgerCsv handles sparse Data columns and skips Sub Total', () => {
  const csv = [
    'Material Transaction Summary,,,,,,,,,,,,,,,,,,,',
    'Organization : All,,,,,,,,,,,,,,,,,,,',
    'Date : 2025-07-01 00:00:00,,,,Terakhir Ditarik: 2026-12-08 02:04:18,,,,,,,,,,,,,,,',
    'Locator,,Search Key,,,Name,,UOM,,Start Qty,MR,CR+,MatTO+,Prod +,Ship -,VendRet -,MatFrom -,P-,Adj+,Last Qty',
    'AMT-JKT - POK,,SKU-01,,,Barang Satu,,PCS,,10,0,0,5,0,0,0,2,0,0,13',
    'Sub Total,,,,,,,,,10,0,0,5,0,0,0,2,0,0,13',
  ].join('\n');

  const parsed = parsePokDataLedgerCsv(csv);
  assert.equal(parsed.ledgerDate, '2025-07-01 00:00:00');
  assert.equal(parsed.pulledAt, '2026-12-08 02:04:18');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].cabang, 'Jakarta');
  assert.equal(parsed.items[0].lastQty, 13);
});

test('parsePokCsv + linkPokWithImIp classifies status and enriches IM_IP route', () => {
  const pokCsv = [
    'Locator,Search Key,Name,UOM,Start Qty,MR,CR+,MatTO+,Prod+,Ship-,VendRet-,MatFrom-,P-,Adj+,Last Qty,Move Qty,Selisih,No. Document,Cabang,Movement Date',
    'AMT-JKT - POK,SKU-1,Barang 1,PCS,0,0,0,10,0,0,0,0,0,0,10,0,10,Tidak Ditemukan,Jakarta,2026-11-20',
    'AMT-SBY - POK,SKU-2,Barang 2,PCS,0,0,0,5,0,0,0,0,0,0,5,5,0,MM-001,Surabaya,2026-12-05',
  ].join('\n');

  const imIpCsv = [
    'Monitor,,,,,,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,',
    ',,Terakhir Ditarik: 2026-12-08 02:06:37,,,,,,,,,,,,,,,,,,,,,,',
    'Organization,Branch From,Locator From,Branch To,Locator To,Movement Date,Document No.,Document Type,Document Status,Product Category,Product Parent Group,Product Value,Product Name,UoM,Volume (M3),Weight (Kg),Movement Qty,Total Volume (M3),Total Weight (Kg),Route No,Route Date,Route Vehicle,Route Car Type,Route Driver,Route Status',
    'AMT,Jakarta,AMT-JKT - GS,Surabaya,AMT-SBY - POK,2026-12-05,MM-001,Inventory Move (Pengepokan),In Progress,ATAP,SPANDEK,SKU-2,Barang 2,PCS,1,10,5,5,50,RT-99,2026-12-06,B 1234 XY,TRUCK,Budi,In Progress',
  ].join('\n');

  const pok = parsePokCsv(pokCsv, Date.UTC(2026, 11, 7));
  const imIp = parseInventoryMoveCsv(imIpCsv, 'pengepokan');
  const linked = linkPokWithImIp(pok, imIp.items);

  assert.equal(linked[0].auditStatus, 'tanpa_dokumen');
  assert.equal(linked[1].auditStatus, 'siap_terima');
  assert.equal(linked[1].linkedImIpRouteNo, 'RT-99');
  assert.equal(linked[1].linkedImIpDriver, 'Budi');

  const summary = analyzePokData(linked);
  assert.equal(summary.noDocCount, 1);
  assert.equal(summary.readyToReceiveCount, 1);
  assert.equal(summary.linkedToImIpCount, 1);
});

test('parseOutstandingCsv skips #REF! rows in Tarikan and parses OUT1 without area', () => {
  const tarikanCsv = [
    'Tarikan,,,,,',
    'Menu,Document Status,Created By,Documentno,Document Date,Area',
    'Inventory Move,In Progress,Andi,IM-001,2026-12-07,Jakarta',
    '#REF!,#REF!,#REF!,#REF!,#REF!,#REF!',
  ].join('\n');

  const parsedTarikan = parseOutstandingCsv(tarikanCsv, 'tarikan');
  assert.equal(parsedTarikan.docs.length, 1);
  assert.equal(parsedTarikan.docs[0].area, 'Jakarta');

  const out1Csv = [
    'OUT1,,,,',
    'Menu,Document Status,Created By,Documentno,Document Date',
    'Sales Order,Draft,Siti,SO-100,2026-12-07 00:00:00',
  ].join('\n');

  const parsedOut1 = parseOutstandingCsv(out1Csv, 'out1');
  assert.equal(parsedOut1.docs.length, 1);
  assert.equal(parsedOut1.docs[0].area, '-');
  assert.equal(parsedOut1.docs[0].docDate, '2026-12-07');
});

test('parseCoCsv normalizes area prefix 01-Jakarta and handles N/0/1 SJ & POD flags', () => {
  const coCsv = [
    'Title,,,,,,,,,,,,,,,,,,,,,,,,,',
    'Dari Tanggal SJ : 2026-03-13,,,,,,,,,,,,,,,,,,,,,,,,,',
    'Sampai Tanggal SJ : 2026-03-13,,,,,,,,,,,,,,,,,,,,,,,,,',
    ',,,,,,,,,,,,,,,,,,,,,,,,,',
    'Area,Marketing Group,Locator,Tanggal SO,Promised Date,Sales Order,Business Partner,No Po,Tanggal SJ,Surat Jalan,PIC,Category,Type,Kode Barang,Nama,Volume,SJ Draft,SJ InProgress,Route Draft,Route Complete,SJ Complete,E-POD,POD,Total Volume,Faktur,Shipment Location',
    '01-Jakarta,PROJECT,AMT-JKT,2026-03-10,2026-03-12,SO-1,PT ABC,PO-1,2026-03-13 00:00:00,SJ-1,Doni,ATAP,GENTENG,K-1,Atap K-1,10,0,0,0,1,1,Y,N,25.5,1,JKT',
    '08-Semarang,RETAIL,AMT-SMG,2026-03-11,2026-03-13,SO-2,CV XYZ,PO-2,2026-03-13 00:00:00,SJ-2,Rina,ATAP,GENTENG,K-2,Atap K-2,5,0,0,0,1,1,N,N,12,-,SMG',
  ].join('\n');

  const parsed = parseCoCsv(coCsv);
  assert.equal(parsed.dateRange, '2026-03-13');
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].areaNormalized, 'Jakarta');
  assert.equal(parsed.items[0].sjDate, '2026-03-13');
  assert.equal(parsed.items[0].isSjComplete, true);
  assert.equal(parsed.items[0].isPodComplete, true);
  assert.equal(parsed.items[1].areaNormalized, 'Semarang');
  assert.equal(parsed.items[1].isSjComplete, true);
  assert.equal(parsed.items[1].isPodComplete, false);

  const summary = analyzeCoData(parsed.items);
  assert.equal(summary.sjDraftCount, 0);
  assert.equal(summary.sjCompleteCount, 2);
  assert.equal(summary.podCompleteCount, 1);
  assert.equal(summary.fakturCount, 1);
});

test('parseMmrCsv converts Excel serial dates and skips summary Σ row', () => {
  const mmrCsv = [
    'Parameter:,Organization,=,AMT_PT',
    ',Movement Date,Between,01-Dec-2026 - 07-Dec-2026',
    'Locator,PO No,Date Ordered,Movement Date,MMR No,Business Partner,UOM,Product,Quantity,SO No',
    'AMT-JKT - RM,PO-10,46358,46359,MMR-10,PT Supplier,KG,Steel Coil,500,SO-10',
    'Σ,,,,,,,,500,',
  ].join('\n');

  const parsed = parseMmrCsv(mmrCsv);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].movementDate, '2026-12-03');
  assert.equal(parsed.items[0].areaNormalized, 'Jakarta');
  assert.equal(parsed.items[0].quantity, 500);
});

test('parseMasterProdukCsv and buildAreaOverview link SKU stock and area metrics', () => {
  const mpCsv = [
    'Kode Produk,Nama Produk,Satuan,Kategori,RPH JKT,RPH KRW,RPH SMG,RPH SBY,RPH JBR,RPH PTK,RPH BJM,RPH PKB,RPH MDN,RPH PLB,RPH MKS',
    'SKU-001,Produk A,LBR,ATAP,10,5,2,0,0,0,0,0,0,0,0',
    'SKU-999,Produk B,PCS,BAJA,1,0,0,0,0,0,0,0,0,0,0',
  ].join('\n');

  const master = parseMasterProdukCsv(mpCsv, new Set(['SKU-001']));
  assert.equal(master[0].hasSystemStock, true);
  assert.equal(master[1].hasSystemStock, false);

  const overview = buildAreaOverview({
    areas: ['Jakarta'],
    mts2Items: [
      {
        id: '1',
        whGroup: 'GS',
        whType: '10-FG',
        area: 'Jakarta',
        locator: 'AMT-JKT',
        parentGroup: 'ATAP',
        classification: 'SKU',
        searchKey: 'SKU-001',
        name: 'Produk A',
        uom: 'LBR',
        startQty: 10,
        mrExternal: 0,
        mrInternal: 0,
        crPlus: 0,
        matToPlus: 0,
        prodPlus: 0,
        shipExtMinus: 0,
        shipIntMinus: 0,
        vendRetMinus: 0,
        matFromMinus: 0,
        pMinus: 0,
        adjPlus: 0,
        internalUse: 0,
        lastQty: 10,
      },
    ],
    pokItems: [],
    imIpItems: [],
    imItems: [],
    tarikanDocs: [],
    coItems: [],
  });

  assert.equal(overview.length, 1);
  assert.equal(overview[0].mts2TotalQty, 10);
});
