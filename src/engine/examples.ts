import type { AnalysisDraft } from './validate';
import { newTierId } from './validate';

/** Hazır örnek: Sevkiyat Kolisi / AMB-001 */
export function examplePackaging(): AnalysisDraft {
  return {
    productName: 'Sevkiyat Kolisi',
    productCode: 'AMB-001',
    unit: 'adet',
    customUnitLabel: '',
    customUnitStep: '1',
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
