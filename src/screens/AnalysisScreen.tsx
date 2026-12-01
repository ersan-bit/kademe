import { Card } from '../components/common';
import { Field, Segmented } from '../components/Field';
import { example7, examplePackaging } from '../engine/examples';
import { fmt, parseTrNumber } from '../engine/format';
import type { Currency, Unit } from '../engine/types';
import { CURRENCY_LABEL, UNIT_LABEL, UNIT_STEP } from '../engine/types';
import type { AnalysisDraft, FieldKey } from '../engine/validate';
import { useStore } from '../state/store';

export function AnalysisScreen() {
  const { draft, setDraft, replaceDraft, validation, showErrors, go, setNotice } = useStore();
  const cur = CURRENCY_LABEL[draft.currency];
  const unit = UNIT_LABEL[draft.unit];

  const set = <K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const err = (k: FieldKey) => {
    const e = validation.fieldErrors[k];
    return e && (showErrors || draft[k].trim() !== '') ? e : undefined;
  };

  const hNum = parseTrNumber(draft.h);
  const hYear = hNum !== null && !Number.isNaN(hNum) ? (draft.hPeriod === 'aylik' ? hNum * 12 : hNum) : null;
  const iNum = parseTrNumber(draft.i);

  const loadExample = (which: 7 | 'amb') => {
    const d = which === 7 ? example7() : examplePackaging();
    replaceDraft(d, which === 7 ? 'Ders Örneği 7' : 'Ambalaj Örneği');
    setNotice({ kind: 'info', text: `${which === 7 ? 'Ders Örneği 7' : 'Ambalaj Örneği'} yüklendi. Sonuç için “Hesapla”ya basın.` });
  };

  return (
    <div className="stack">
      <div className="example-bar">
        <div>
          <strong>Hazır örnekler</strong>
          <span className="muted"> — girdileri ve fiyat kademelerini birlikte doldurur.</span>
        </div>
        <div className="btn-row">
          <button className="btn btn-outline" onClick={() => loadExample(7)}>
            Ders Örneği 7’yi Yükle
          </button>
          <button className="btn btn-outline" onClick={() => loadExample('amb')}>
            Ambalaj Örneğini Yükle
          </button>
        </div>
      </div>

      <Card title="Ürün" subtitle="Analizin hangi hammadde veya montaj parçası için yapıldığını belirtin.">
        <div className="grid-2">
          <Field id="productName" label="Ürün adı" numeric={false} value={draft.productName} onChange={(v) => set('productName', v)} placeholder="ör. Montaj Parçası" hint="Rapor ve senaryo listesinde görünür." />
          <Field id="productCode" label="Ürün kodu" numeric={false} value={draft.productCode} onChange={(v) => set('productCode', v)} placeholder="ör. MNT-007" hint="Stok veya malzeme kodu." />
        </div>
        <div className="grid-2">
          <div className="field">
            <span className="field-label">Birim</span>
            <Segmented<Unit>
              label="Birim"
              value={draft.unit}
              onChange={(v) => set('unit', v)}
              options={[
                { value: 'adet', label: 'adet' },
                { value: 'kg', label: 'kg' },
                { value: 'metre', label: 'metre' },
              ]}
            />
            <p className="field-hint">
              Sipariş adımı: <strong>{fmt(UNIT_STEP[draft.unit], 0, 2)} {unit}</strong>. Q ve kademe sınırları bu adıma uymalıdır.
            </p>
          </div>
          <div className="field">
            <span className="field-label">Para birimi</span>
            <Segmented<Currency>
              label="Para birimi"
              value={draft.currency}
              onChange={(v) => set('currency', v)}
              options={[
                { value: 'TRY', label: 'TRY (TL)' },
                { value: 'USD', label: 'USD' },
              ]}
            />
            <p className="field-hint">Tüm maliyetler ve fiyatlar bu para biriminde girilir.</p>
          </div>
        </div>
      </Card>

      <Card title="Talep ve maliyet parametreleri" subtitle="Sabit yıllık talep, sabit parti büyüklüğü, partinin tek seferde teslimi; stok dışı kalmaya izin verilmez.">
        <div className="grid-2">
          <Field id="D" symbol="D" label="Yıllık gereksinim" unit={`${unit}/yıl`} value={draft.D} onChange={(v) => set('D', v)} error={err('D')} hint="Bir yılda kullanılacak toplam miktar. Pozitif olmalı." placeholder="ör. 300.000" />
          <Field id="A1" symbol="A₁" label="Sipariş verme maliyeti" unit={`${cur}/parti`} value={draft.A1} onChange={(v) => set('A1', v)} error={err('A1')} hint="Her sipariş için katlanılan sabit maliyet. Pozitif olmalı." placeholder="ör. 80" />
          <Field id="A2" symbol="A₂" label="İlave parti maliyeti" unit={`${cur}/parti`} value={draft.A2} onChange={(v) => set('A2', v)} error={err('A2')} hint="Teslim alma, kontrol vb. parti başına ek maliyet. Varsayılan 0." />
          <Field
            id="i"
            symbol="i"
            label="Yıllık stokta bulundurma maliyet oranı"
            prefix="%"
            unit="/yıl"
            value={draft.i}
            onChange={(v) => set('i', v)}
            error={err('i')}
            hint={
              <>
                Stok değerinin yıllık yüzdesi. Hesapta ondalığa çevrilir
                {iNum !== null && !Number.isNaN(iNum) && iNum >= 0 ? (
                  <>
                    : <span className="num-inline">%{fmt(iNum, 0, 4)} → {fmt(iNum / 100, 0, 6)}</span>
                  </>
                ) : (
                  '.'
                )}
              </>
            }
            placeholder="ör. 20"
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
                label="h dönemi"
                value={draft.hPeriod}
                onChange={(v) => set('hPeriod', v)}
                options={[
                  { value: 'aylik', label: 'Aylık' },
                  { value: 'yillik', label: 'Yıllık' },
                ]}
              />
            }
            hint={
              <>
                Örnek 7’de k ile gösterilir. Varsayılan 0.
                {draft.hPeriod === 'aylik' && hYear !== null && hNum !== null && hNum >= 0 && (
                  <>
                    {' '}
                    Yıllığa çevrilir: <span className="num-inline">{fmt(hNum, 0, 6)} × 12 = {fmt(hYear, 0, 6)} {cur}/{unit}/yıl</span>
                  </>
                )}
              </>
            }
          />
        </div>
      </Card>

      <div className="screen-actions">
        <span className="muted">Sonraki adım: kümülatif üst sınırlar ve birim fiyatlar.</span>
        <button className="btn btn-secondary" onClick={() => go('kademeler')}>
          Fiyat Kademelerine Geç →
        </button>
      </div>
    </div>
  );
}
