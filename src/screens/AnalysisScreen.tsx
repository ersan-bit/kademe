import type { ReactNode } from 'react';
import { tx, txUnit } from '../components/common';
import { Field, Segmented } from '../components/Field';
import { Tex } from '../components/Tex';
import { fmt, parseTrNumber } from '../engine/format';
import type { Currency, Unit } from '../engine/types';
import { CURRENCY_LABEL, UNIT_LABEL, UNIT_STEP } from '../engine/types';
import type { AnalysisDraft, FieldKey } from '../engine/validate';
import { useStore } from '../state/store';

function FormSection({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="form-section">
      <div className="form-section-intro">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="form-section-fields">{children}</div>
    </section>
  );
}

export function AnalysisScreen() {
  const { draft, setDraft, validation, showErrors, go } = useStore();
  const cur = CURRENCY_LABEL[draft.currency];
  const unit = UNIT_LABEL[draft.unit];

  const set = <K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const err = (k: FieldKey) => {
    const e = validation.fieldErrors[k];
    return e && (showErrors || draft[k].trim() !== '') ? e : undefined;
  };

  const hNum = parseTrNumber(draft.h);
  const hValid = hNum !== null && !Number.isNaN(hNum) && hNum >= 0;
  const iNum = parseTrNumber(draft.i);
  const iValid = iNum !== null && !Number.isNaN(iNum) && iNum >= 0;

  return (
    <div className="stack">
      <div className="form-sheet">
        <FormSection title="Ürün" description="Analizin hangi hammadde veya parça için yapıldığı. Ad ve kod raporlarda ve senaryo listesinde görünür.">
          <div className="grid-2">
            <Field id="productName" label="Ürün adı" numeric={false} value={draft.productName} onChange={(v) => set('productName', v)} placeholder="Örneğin montaj parçası" />
            <Field id="productCode" label="Ürün kodu" numeric={false} value={draft.productCode} onChange={(v) => set('productCode', v)} placeholder="Örneğin MNT-007" />
          </div>
          <div className="grid-2">
            <div className="field">
              <span className="field-label">Birim</span>
              <Segmented<Unit>
                label="Birim"
                value={draft.unit}
                onChange={(v) => set('unit', v)}
                options={[
                  { value: 'adet', label: 'Adet' },
                  { value: 'kg', label: 'Kilogram' },
                  { value: 'metre', label: 'Metre' },
                ]}
              />
              <p className="field-hint">
                Sipariş miktarı {fmt(UNIT_STEP[draft.unit], 0, 2)} {unit} adımlarla artar. Kademe sınırları da bu adıma uymalıdır.
              </p>
            </div>
            <div className="field">
              <span className="field-label">Para birimi</span>
              <Segmented<Currency>
                label="Para birimi"
                value={draft.currency}
                onChange={(v) => set('currency', v)}
                options={[
                  { value: 'TRY', label: 'Türk lirası' },
                  { value: 'USD', label: 'ABD doları' },
                ]}
              />
              <p className="field-hint">Bütün maliyet ve fiyatlar bu para biriminde girilir.</p>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Talep ve maliyetler"
          description="Talep yıl boyunca sabit hızla oluşur, her sipariş tek seferde teslim alınır ve stoksuz kalmaya izin verilmez."
        >
          <div className="grid-2">
            <Field
              id="D"
              symbol="D"
              label="Yıllık gereksinim"
              unit={`${unit}/yıl`}
              value={draft.D}
              onChange={(v) => set('D', v)}
              error={err('D')}
              hint="Bir yılda kullanılacak toplam miktar."
              placeholder="300.000"
            />
            <Field
              id="A1"
              symbol="A_1"
              label="Sipariş verme maliyeti"
              unit={`${cur}/sipariş`}
              value={draft.A1}
              onChange={(v) => set('A1', v)}
              error={err('A1')}
              hint="Her sipariş için ödenen sabit tutar."
              placeholder="80"
            />
            <Field
              id="A2"
              symbol="A_2"
              label="İlave parti maliyeti"
              unit={`${cur}/sipariş`}
              value={draft.A2}
              onChange={(v) => set('A2', v)}
              error={err('A2')}
              hint="Teslim alma, kalite kontrol gibi siparişe bağlı ek tutar. Yoksa 0 bırakın."
            />
            <Field
              id="i"
              symbol="i"
              label="Stokta bulundurma oranı"
              prefix="%"
              unit="yıllık"
              value={draft.i}
              onChange={(v) => set('i', v)}
              error={err('i')}
              placeholder="20"
              hint={
                iValid ? (
                  <>
                    Hesapta ondalığa çevrilir: <Tex math={`i = \\tfrac{${tx(iNum as number, 0, 4)}}{100} = ${tx((iNum as number) / 100, 0, 6)}`} />
                  </>
                ) : (
                  'Stokta bekleyen malın değerine yıllık uygulanan oran.'
                )
              }
            />
            <Field
              id="h"
              symbol="h"
              label="Birim depolama maliyeti"
              unit={`${cur}/${unit}/${draft.hPeriod === 'aylik' ? 'ay' : 'yıl'}`}
              value={draft.h}
              onChange={(v) => set('h', v)}
              error={err('h')}
              addon={
                <Segmented
                  label="Depolama maliyetinin dönemi"
                  value={draft.hPeriod}
                  onChange={(v) => set('hPeriod', v)}
                  options={[
                    { value: 'aylik', label: 'Aylık' },
                    { value: 'yillik', label: 'Yıllık' },
                  ]}
                />
              }
              hint={
                draft.hPeriod === 'aylik' && hValid ? (
                  <>
                    Yıllığa çevrilir:{' '}
                    <Tex math={`h = ${tx(hNum as number, 0, 6)} \\times 12 = ${tx((hNum as number) * 12, 0, 6)}${txUnit(`${cur}/${unit}/yıl`)}`} />
                  </>
                ) : (
                  'Bir birimi bir dönem depolamanın maliyeti. Yoksa 0 bırakın.'
                )
              }
            />
          </div>
        </FormSection>
      </div>

      <div className="screen-actions">
        <span />
        <button className="btn btn-secondary" onClick={() => go('kademeler')}>
          Fiyat kademelerine geç
        </button>
      </div>
    </div>
  );
}
