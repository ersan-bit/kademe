// KADEME hesap motoru veri tipleri
import { t } from '../i18n';

export type Unit =
  | 'adet'
  | 'koli'
  | 'paket'
  | 'kutu'
  | 'palet'
  | 'rulo'
  | 'cift'
  | 'takim'
  | 'top'
  | 'gram'
  | 'kg'
  | 'ton'
  | 'metre'
  | 'm2'
  | 'litre'
  | 'm3'
  | 'ozel';
export type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP' | 'CHF' | 'JPY' | 'CNY';
/** Stok bulundurma maliyetinin hesaplandığı stok düzeyi: ortalama stok Ī = Q/2 veya en büyük stok I_enb = Q */
export type StockBasis = 'ortalama' | 'enb';

export interface UnitDef {
  id: Exclude<Unit, 'ozel'>;
  /** Metinlerde ve formüllerde kullanılan kısa ad */
  label: string;
  /** Seçim listesinde görünen ad */
  name: string;
  /** Sayılabilir birim mi? Evetse sipariş miktarı tam sayıdır; değilse ondalıklı olabilir. */
  integer: boolean;
  group: 'Sayılabilir' | 'Kütle' | 'Uzunluk' | 'Alan' | 'Hacim';
}

/** Hazır birim kataloğu; "ozel" (Diğer) seçildiğinde birimin adını kullanıcı yazar ve sayılabilir kabul edilir.
 *  label ve name etkin dile göre okunur (src/i18n/locales/<dil>/units.ts). */
function unit(id: UnitDef['id'], integer: boolean, group: UnitDef['group']): UnitDef {
  return {
    id,
    integer,
    group,
    get label() {
      return t(`units.label_${id}`);
    },
    get name() {
      return t(`units.name_${id}`);
    },
  };
}

export const UNITS: UnitDef[] = [
  unit('adet', true, 'Sayılabilir'),
  unit('koli', true, 'Sayılabilir'),
  unit('paket', true, 'Sayılabilir'),
  unit('kutu', true, 'Sayılabilir'),
  unit('palet', true, 'Sayılabilir'),
  unit('rulo', true, 'Sayılabilir'),
  unit('cift', true, 'Sayılabilir'),
  unit('takim', true, 'Sayılabilir'),
  unit('top', true, 'Sayılabilir'),
  unit('gram', true, 'Kütle'),
  unit('kg', false, 'Kütle'),
  unit('ton', false, 'Kütle'),
  unit('metre', false, 'Uzunluk'),
  unit('m2', false, 'Alan'),
  unit('litre', false, 'Hacim'),
  unit('m3', false, 'Hacim'),
];

/** Ondalıklı (ölçülebilir) birimlerde miktarların gösterildiği en çok ondalık hane */
export const CONTINUOUS_DECIMALS = 3;
/** Birim grupları (kimlik olarak Türkçe adlar; görünen ad için unitGroupName) */
export const UNIT_GROUPS: UnitDef['group'][] = ['Sayılabilir', 'Kütle', 'Uzunluk', 'Alan', 'Hacim'];
const GROUP_KEY: Record<UnitDef['group'], string> = { Sayılabilir: 'countable', Kütle: 'mass', Uzunluk: 'length', Alan: 'area', Hacim: 'volume' };
/** Birim grubunun etkin dildeki adı */
export const unitGroupName = (g: UnitDef['group']) => t(`units.group_${GROUP_KEY[g]}`);

/** "ozel" birimde ad yazılmamışsa kullanılan genel ad ("birim") */
export const genericUnitLabel = () => t('units.generic');

function currency(id: Currency): { id: Currency; label: string; name: string } {
  return {
    id,
    get label() {
      return t(`units.cur_${id}`);
    },
    get name() {
      return t(`units.curName_${id}`);
    },
  };
}

export const CURRENCIES: { id: Currency; label: string; name: string }[] = (['TRY', 'USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CNY'] as Currency[]).map(currency);

/** Para biriminin kısa gösterimi (TL, USD...); etkin dile göre okunur */
export const CURRENCY_LABEL = new Proxy({} as Record<Currency, string>, {
  get: (_o, k) => (typeof k === 'string' && CURRENCIES.some((c) => c.id === k) ? t(`units.cur_${k}`) : undefined),
  has: (_o, k) => CURRENCIES.some((c) => c.id === k),
  ownKeys: () => CURRENCIES.map((c) => c.id),
  getOwnPropertyDescriptor: (_o, k) =>
    CURRENCIES.some((c) => c.id === k) ? { enumerable: true, configurable: true, value: t(`units.cur_${String(k)}`) } : undefined,
}) as Record<Currency, string>;

/** Hazır birimin tanımı; "ozel" veya tanınmayan değerde undefined */
export function unitDef(u: string): UnitDef | undefined {
  return UNITS.find((x) => x.id === u);
}

/** Bir fiyat kademesi: upper = Nⱼ (kümülatif üst sınır), null = ∞ */
export interface TierInput {
  upper: number | null;
  price: number;
}

/** Doğrulanmış sayısal model girdisi (kullanıcı birimleriyle) */
export interface ModelInput {
  unit: Unit;
  unitLabel: string; // birimin metinlerdeki adı (özel birimde kullanıcının yazdığı)
  integer: boolean; // sayılabilir birim: miktarlar tam sayı
  currency: Currency;
  D: number; // birim/yıl
  A1: number; // para/parti
  A2: number; // para/parti
  iPercent: number; // %/yıl
  stockBasis: StockBasis; // stok maliyetinin hesaplandığı stok düzeyi
  tiers: TierInput[];
  /** Teslim süresi L (gün); girilmediyse null: yeniden sipariş noktası hesaplanmaz */
  leadDays?: number | null;
  /** Yıllık çalışma günü G (varsayılan 365); sipariş aralığı ve R bu gün sayısıyla hesaplanır */
  yearDays?: number;
}

/** Hesapta kullanılan kademe bilgisi */
export interface Tier {
  j: number; // 1 tabanlı kademe numarası
  lower: number; // Nⱼ₋₁
  upper: number | null; // Nⱼ (null = ∞)
  price: number; // cⱼ
  Vlower: number; // V(Nⱼ₋₁)
  F: number; // V(Nⱼ₋₁) − cⱼ·Nⱼ₋₁ (yalnız kod içi yardımcı değişken; arayüzde açık yazılır)
}

/** Hesaba hazır parametreler (yıllık ve ondalık) */
export interface Params {
  unit: Unit;
  unitLabel: string;
  currency: Currency;
  integer: boolean; // sayılabilir birim: Q tam sayıya yuvarlanır
  decimals: number; // miktarların gösterimdeki en çok ondalık hanesi (0 veya 3)
  D: number;
  A1: number;
  A2: number;
  A: number; // A₁ + A₂
  i: number; // ondalık
  iPercent: number;
  stockBasis: StockBasis;
  tiers: Tier[];
  leadDays: number | null; // L (gün) veya null
  yearDays: number; // G (gün/yıl)
}

/** K(Q) maliyet dökümü */
export interface CostBreakdown {
  Q: number;
  tierJ: number;
  V: number; // V(Q)
  avgUnitCost: number; // c̄(Q) = V(Q)/Q
  hQ: number; // h(Q) = i·c̄(Q) = i·V(Q)/Q (yıllık birim stok bulundurma maliyeti)
  ordersPerYear: number; // D/Q
  stock: number; // stok maliyetinin hesaplandığı stok düzeyi: Ī = Q/2 veya I_enb = Q
  ordering: number; // A₁D/Q
  extraLot: number; // A₂D/Q
  purchase: number; // D·V(Q)/Q
  holding: number; // h(Q)·Ī = i·V(Q)/2 veya h(Q)·I_enb = i·V(Q)
  total: number; // K(Q)
}

/** Adayın kaynağı: Qⱼ⁰'ın aşağı/yukarı tam sayıya yuvarlanması ya da (ondalıklı birimde) kendisi */
export type CandidateSource = 'asagi' | 'yukari' | 'teorik';

export interface Candidate {
  Q: number;
  tierJ: number; // adayı üreten kademe (Qⱼ⁰'ı kendi aralığında olan j)
  sources: CandidateSource[];
  cost: CostBreakdown;
  isBest: boolean;
}

export interface TierAnalysis {
  tier: Tier;
  denom: number; // icⱼ
  numer: number; // ortalama stokta 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁], en büyük stokta D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]
  Q0: number; // teorik Qⱼ⁰
  inRange: boolean; // Nⱼ₋₁ < Qⱼ⁰ ≤ Nⱼ: geçerli (gerçekleşebilir) çözüm
  floorQ: number | null; // sayılabilir birimde ⌊Qⱼ⁰⌋ (yalnız aralıktaysa)
  ceilQ: number | null; // sayılabilir birimde ⌈Qⱼ⁰⌉ (yalnız aralıktaysa)
  candidates: Candidate[]; // bu kademenin adayları; Qⱼ⁰ aralık dışındaysa boş
  bestInTier: Candidate | null; // Qⱼ⁰ aralık dışındaysa null
}

export interface OptimizationResult {
  params: Params;
  tiers: TierAnalysis[];
  candidates: Candidate[]; // tüm adaylar, Q'ya göre artan
  best: Candidate;
  bestTier: Tier; // Q*'ın düştüğü kademe aralığı
}

export interface ReferenceComparison {
  reference: OptimizationResult; // indirimsiz (tüm miktarlara c₁)
  savings: number; // K_ref − K(Q*)
  savingsPct: number; // savings / K_ref
}
