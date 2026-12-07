import type { AnalysisDraft } from './validate';
import { newTierId } from './validate';
import { convertNumberString, decimalSep } from './format';
import { t } from '../i18n';

/** Örnekteki sayılar Türkçe biçimde yazılıdır; taslağa etkin dilin biçimiyle yazılır (girdiler o biçimde okunur). */
const num = (trValue: string) => convertNumberString(trValue, ',', decimalSep());

/** Hazır örnek: Sevkiyat Kolisi / AMB-001 (ad ve kod etkin dilde) */
export function examplePackaging(): AnalysisDraft {
  return {
    productName: t('examples.packagingName'),
    productCode: t('examples.packagingCode'),
    unit: 'adet',
    customUnitLabel: '',
    currency: 'TRY',
    D: num('8.000'),
    A1: num('400'),
    A2: num('50'),
    i: num('20'),
    stockBasis: 'ortalama',
    L: '',
    G: num('365'),
    legacyH: '',
    tiers: [
      { id: newTierId(), upper: num('500'), unlimited: false, price: num('50') },
      { id: newTierId(), upper: num('1.000'), unlimited: false, price: num('47') },
      { id: newTierId(), upper: '', unlimited: true, price: num('44') },
    ],
  };
}
