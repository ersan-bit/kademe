import type { AnalysisDraft } from './validate';
import { newTierId } from './validate';

/** Ders Örneği 7 — Montaj Parçası / MNT-007 */
export function example7(): AnalysisDraft {
  return {
    productName: 'Montaj Parçası',
    productCode: 'MNT-007',
    unit: 'adet',
    currency: 'USD',
    D: '300.000',
    A1: '80',
    A2: '20',
    i: '20',
    h: '0,10',
    hPeriod: 'aylik',
    tiers: [
      { id: newTierId(), upper: '10.000', unlimited: false, price: '1,00' },
      { id: newTierId(), upper: '30.000', unlimited: false, price: '0,98' },
      { id: newTierId(), upper: '50.000', unlimited: false, price: '0,96' },
      { id: newTierId(), upper: '', unlimited: true, price: '0,94' },
    ],
  };
}

/** Ambalaj Örneği — Sevkiyat Kolisi / AMB-001 */
export function examplePackaging(): AnalysisDraft {
  return {
    productName: 'Sevkiyat Kolisi',
    productCode: 'AMB-001',
    unit: 'adet',
    currency: 'TRY',
    D: '8.000',
    A1: '400',
    A2: '50',
    i: '20',
    h: '0',
    hPeriod: 'yillik',
    tiers: [
      { id: newTierId(), upper: '500', unlimited: false, price: '50' },
      { id: newTierId(), upper: '1.000', unlimited: false, price: '47' },
      { id: newTierId(), upper: '', unlimited: true, price: '44' },
    ],
  };
}
