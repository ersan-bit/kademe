import type { ReactNode } from 'react';
import { parseNumber, toInputString, percentFirst } from '../engine/format';
import { CURRENCIES, UNIT_GROUPS, UNITS, unitGroupName, type Currency, type Unit } from '../engine/types';
import { t } from '../i18n';
import { Tex } from './Tex';

interface Props {
  id: string;
  /** LaTeX sembolü, ör. "A_1" */
  symbol?: string;
  label: string;
  unit?: ReactNode;
  hint?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  numeric?: boolean;
  placeholder?: string;
  addon?: ReactNode;
  prefix?: ReactNode;
}

export function Field({ id, symbol, label, unit, hint, value, onChange, error, numeric = true, placeholder, addon, prefix }: Props) {
  // "%" önek olarak verildiyse, yüzde işaretini sona yazan dillerde (20%) birimden önce sona alınır.
  const pctAfter = prefix === '%' && !percentFirst();
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id} className="field-label">
        <span>{label}</span>
        {symbol && <Tex math={symbol} className="field-sym" />}
      </label>
      <div className="input-row">
        <div className="input-wrap">
          {prefix && !pctAfter && <span className="input-prefix">{prefix}</span>}
          <input
            id={id}
            type="text"
            inputMode={numeric ? 'decimal' : 'text'}
            autoComplete="off"
            className={numeric ? 'num' : ''}
            value={value}
            placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={error ? errId : hint ? hintId : undefined}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => {
              if (!numeric) return;
              const n = parseNumber(value);
              if (n !== null && !Number.isNaN(n)) {
                const f = toInputString(n);
                if (f !== value) onChange(f);
              }
            }}
          />
          {pctAfter && <span className="input-unit">%</span>}
          {unit && <span className="input-unit">{unit}</span>}
        </div>
        {addon}
      </div>
      {/* İpucu ve hata aynı yeri paylaşır; mesaj değişince alan büyüyüp küçülmez. */}
      <div className="field-msg">
        <p id={hintId} className="field-hint" aria-hidden={!!error} style={error ? { visibility: 'hidden' } : undefined}>
          {hint ?? ' '}
        </p>
        {error && (
          <p id={errId} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** Gruplanmış birim listesi; en sonda kullanıcının kendi birimini yazdığı "Diğer" seçeneği */
export function UnitSelect({ id, value, onChange }: { id: string; value: Unit; onChange: (v: Unit) => void }) {
  return (
    <select id={id} className="select-wide" value={value} onChange={(e) => onChange(e.target.value as Unit)}>
      {UNIT_GROUPS.map((g) => (
        <optgroup key={g} label={unitGroupName(g)}>
          {UNITS.filter((u) => u.group === g).map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </optgroup>
      ))}
      <optgroup label={t('field.otherGroup')}>
        <option value="ozel">{t('field.otherUnitOption')}</option>
      </optgroup>
    </select>
  );
}

export function CurrencySelect({ id, value, onChange }: { id: string; value: Currency; onChange: (v: Currency) => void }) {
  return (
    <select id={id} className="select-wide" value={value} onChange={(e) => onChange(e.target.value as Currency)}>
      {CURRENCIES.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} ({c.label})
        </option>
      ))}
    </select>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
