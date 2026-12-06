import { useState, type ReactNode } from 'react';
import { FilePlus2, TriangleAlert } from 'lucide-react';
import { tx } from '../components/common';
import { CurrencySelect, Field, UnitSelect } from '../components/Field';
import { Tex } from '../components/Tex';
import { parseTrNumber } from '../engine/format';
import type { StockBasis } from '../engine/types';
import { CUSTOM_UNIT_MAX, draftCurrencyLabel, draftInteger, draftUnitLabel, type AnalysisDraft, type FieldKey } from '../engine/validate';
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

const STOCK_BASIS_OPTIONS: { value: StockBasis; label: ReactNode; detail: ReactNode }[] = [
  {
    value: 'ortalama',
    label: (
      <>
        Ortalama stok (<Tex math="\bar I" />) üzerinden
      </>
    ),
    detail: (
      <>
        <Tex math="\bar I = \tfrac{Q}{2}" />, yıllık stok bulundurma maliyeti <Tex math="h(Q)\,\bar I = \tfrac{i\,V(Q)}{2}" />
      </>
    ),
  },
  {
    value: 'enb',
    label: (
      <>
        En büyük stok (<Tex math="I_{enb}" />) üzerinden
      </>
    ),
    detail: (
      <>
        <Tex math="I_{enb} = Q" />, yıllık stok bulundurma maliyeti <Tex math="h(Q)\,I_{enb} = i\,V(Q)" />
      </>
    ),
  },
];

/** İşletmenin stok bulundurma maliyetini hangi stok düzeyi üzerinden hesapladığı */
function StockBasisChoice({ value, onChange }: { value: StockBasis; onChange: (v: StockBasis) => void }) {
  return (
    <div className="field stock-basis">
      <span className="field-label" id="stockBasisLabel">
        İşletme stok maliyetlerini nasıl hesaplıyor?
      </span>
      <div className="choice-cards" role="radiogroup" aria-labelledby="stockBasisLabel">
        {STOCK_BASIS_OPTIONS.map((o) => (
          <button
            type="button"
            key={o.value}
            role="radio"
            aria-checked={value === o.value}
            className={`choice-card${value === o.value ? ' on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            <span className="choice-dot" aria-hidden="true" />
            <span className="choice-text">
              <strong>{o.label}</strong>
              <span>{o.detail}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="field-hint">Program hesabı seçilen stok düzeyine göre yapar; formüller, çözüm adımları, grafikler ve raporlar bu seçimi izler.</p>
    </div>
  );
}

export function AnalysisScreen() {
  const { draft, setDraft, validation, showErrors, go, newAnalysis } = useStore();
  const [confirmNew, setConfirmNew] = useState(false);
  const cur = draftCurrencyLabel(draft);
  const unit = draftUnitLabel(draft);
  const integer = draftInteger(draft);

  const set = <K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const err = (k: FieldKey) => {
    const e = validation.fieldErrors[k];
    return e && (showErrors || draft[k].trim() !== '') ? e : undefined;
  };

  const iNum = parseTrNumber(draft.i);
  const iValid = iNum !== null && !Number.isNaN(iNum) && iNum > 0;

  return (
    <div className="stack">
      <div className="new-analysis-bar">
        {confirmNew ? (
          <div className="confirm-inline" role="group" aria-label="Yeni analiz onayı">
            <span>Bu ekrandaki ve fiyat kademelerindeki girdiler temizlenecek. Kayıtlı senaryolar etkilenmez.</span>
            <button
              className="btn btn-sm btn-danger"
              onClick={() => {
                newAnalysis();
                setConfirmNew(false);
              }}
            >
              Evet, yeni analiz başlat
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setConfirmNew(false)}>
              Vazgeç
            </button>
          </div>
        ) : (
          <button className="btn btn-sm btn-secondary" onClick={() => setConfirmNew(true)} title="Girdileri temizleyip Ayarlar’daki varsayılanlarla yeni analiz başlatır">
            <FilePlus2 size={15} strokeWidth={1.9} aria-hidden="true" />
            Yeni analiz
          </button>
        )}
      </div>
      <div className="form-sheet">
        <FormSection title="Ürün" description="Analizin hangi hammadde veya parça için yapıldığı. Ad ve kod raporlarda ve senaryo listesinde görünür.">
          <div className="grid-2">
            <Field id="productName" label="Ürün adı" numeric={false} value={draft.productName} onChange={(v) => set('productName', v)} placeholder="Örneğin montaj parçası" />
            <Field id="productCode" label="Ürün kodu" numeric={false} value={draft.productCode} onChange={(v) => set('productCode', v)} placeholder="Örneğin MNT-007" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="unitSel">
                Birim
              </label>
              <UnitSelect id="unitSel" value={draft.unit} onChange={(v) => set('unit', v)} />
              <p className="field-hint">
                {draft.unit === 'ozel'
                  ? 'Birimin adını aşağıya yazın. Sipariş miktarı ve kademe sınırları tam sayı olur.'
                  : integer
                    ? `Sayılabilir birim: sipariş miktarı ve kademe sınırları tam sayı ${unit} olur.`
                    : `Ölçülebilir birim: sipariş miktarı ve kademe sınırları ondalıklı olabilir.`}
              </p>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="curSel">
                Para birimi
              </label>
              <CurrencySelect id="curSel" value={draft.currency} onChange={(v) => set('currency', v)} />
              <p className="field-hint">Bütün maliyet ve fiyatlar bu para biriminde girilir.</p>
            </div>
          </div>
          {draft.unit === 'ozel' && (
            <div className="grid-2">
              <Field
                id="customUnitLabel"
                label="Özel birimin adı"
                numeric={false}
                value={draft.customUnitLabel}
                onChange={(v) => set('customUnitLabel', v.slice(0, CUSTOM_UNIT_MAX))}
                error={err('customUnitLabel')}
                placeholder="Örneğin bidon"
                hint={`Raporlarda ve tablolarda bu ad kullanılır (en çok ${CUSTOM_UNIT_MAX} karakter).`}
              />
            </div>
          )}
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
              label="Yıllık stok bulundurma maliyeti oranı"
              prefix="%"
              unit="yıllık"
              value={draft.i}
              onChange={(v) => set('i', v)}
              error={err('i')}
              placeholder="20"
              hint={
                <>
                  Sermaye (bağlanan paranın faizi), depolama, sigorta, eskime ve diğer stok bulundurma maliyetlerinin tamamını kapsar; malın değerine yıllık uygulanır.
                  {iValid && (
                    <>
                      {' '}
                      Hesapta ondalığa çevrilir: <Tex math={`i = \\tfrac{${tx(iNum as number, 0, 4)}}{100} = ${tx((iNum as number) / 100, 0, 6)}`} />
                    </>
                  )}
                </>
              }
            />
          </div>
          <StockBasisChoice value={draft.stockBasis} onChange={(v) => set('stockBasis', v)} />
          {draft.legacyH && (
            <div className="banner warn" role="status">
              <TriangleAlert size={18} strokeWidth={2} aria-hidden="true" />
              <p>
                Bu kayıtta eski sürümde girilmiş birim depolama maliyeti (h = {draft.legacyH}) vardı. h artık ayrı bir girdi olmadığı için kaldırıldı; sonuç yalnız{' '}
                <Tex math="i" /> ile hesaplandı. Depolama maliyeti <Tex math="i" /> oranının içinde yer almalıdır.
              </p>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => set('legacyH', '')}>
                Anladım
              </button>
            </div>
          )}
        </FormSection>

        <FormSection
          title="Teslim süresi ve çalışma günleri"
          description="Yeniden sipariş noktası (R) ve siparişler arası süre için. Teslim süresi boş bırakılırsa sipariş miktarı yine hesaplanır, yalnız R hesaplanmaz."
        >
          <div className="grid-2">
            <Field
              id="L"
              symbol="L"
              label="Teslim süresi"
              unit="gün"
              value={draft.L}
              onChange={(v) => set('L', v)}
              error={err('L')}
              placeholder="İsteğe bağlı"
              hint="Siparişin verilmesinden malın teslim alınmasına kadar geçen süre."
            />
            <Field
              id="G"
              symbol="G"
              label="Yıllık çalışma günü"
              unit="gün/yıl"
              value={draft.G}
              onChange={(v) => set('G', v)}
              error={err('G')}
              placeholder="365"
              hint={
                <>
                  Talebin oluştuğu gün sayısı (ör. 365, 300 veya 250). Günlük talep <Tex math="d = D/G" />, yeniden sipariş noktası <Tex math="R = D\,L/G" /> olur.
                </>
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
