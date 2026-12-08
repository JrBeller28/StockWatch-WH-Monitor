import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMts2Csv,
  filterMts2Items,
  formatNumber,
  formatSignedNumber,
  pokStatusLabel,
} from './formatters';
import type { Mts2Item } from './types';

const SAMPLE_MTS2: Mts2Item[] = [
  {
    id: '1',
    whGroup: 'GOODSTOCK',
    whType: '10-FG',
    area: 'Jakarta',
    locator: 'AMT-JKT-01',
    parentGroup: 'ATAP',
    classification: 'SKU',
    searchKey: 'SKU-B',
    name: 'Atap B',
    uom: 'LBR',
    startQty: 0,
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
    lastQty: -5,
  },
  {
    id: '2',
    whGroup: 'GOODSTOCK',
    whType: '21-RM',
    area: 'Jakarta',
    locator: 'AMT-JKT-02',
    parentGroup: 'COIL',
    classification: 'RM',
    searchKey: 'SKU-A',
    name: 'Coil A',
    uom: 'KG',
    startQty: 100,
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
    lastQty: 120,
  },
];

test('formatters format numbers, signed numbers, and POK status labels', () => {
  assert.equal(formatSignedNumber(15), '+15');
  assert.equal(formatSignedNumber(-3), '-3');
  assert.equal(formatSignedNumber(0), '0');
  assert.ok(formatNumber(1200).includes('1.200'));
  assert.equal(pokStatusLabel('tanpa_dokumen'), 'Tanpa Dokumen MM');
});

test('filterMts2Items filters by stock status, WH type, unregistered SKUs, and sorts', () => {
  const masterSet = new Set(['SKU-A']);

  const negatives = filterMts2Items(SAMPLE_MTS2, { stockFilter: 'NEGATIVE' });
  assert.equal(negatives.length, 1);
  assert.equal(negatives[0].searchKey, 'SKU-B');

  const unregistered = filterMts2Items(SAMPLE_MTS2, {
    stockFilter: 'UNREGISTERED',
    masterKodeSet: masterSet,
  });
  assert.equal(unregistered.length, 1);
  assert.equal(unregistered[0].searchKey, 'SKU-B');

  const sortedSku = filterMts2Items(SAMPLE_MTS2, { sortBy: 'SKU_ASC' });
  assert.equal(sortedSku[0].searchKey, 'SKU-A');

  const csv = buildMts2Csv(SAMPLE_MTS2);
  assert.ok(csv.includes('SKU-A'));
  assert.ok(csv.includes('Last Qty'));
});
