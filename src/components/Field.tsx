import type { ReactNode } from 'react';
import { parseTrNumber, toInputString } from '../engine/format';

interface Props {
  id: string;
  symbol?: ReactNode;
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
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id} className="field-label">
        {symbol && <span className="sym">{symbol}</span>}
        <span>{label}</span>
      </label>
      <div className="input-row">
        <div className="input-wrap">
          {prefix && <span className="input-prefix">{prefix}</span>}
          <input
            id={id}
            type="text"
            inputMode={numeric ? 'decimal' : 'text'}
            autoComplete="off"
            className={numeric ? 'num' : ''}
            value={value}
            placeholder={placeholder}
            aria-invalid={!!error}
            aria-describedby={`${hintId}${error ? ' ' + errId : ''}`}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => {
              if (!numeric) return;
              const n = parseTrNumber(value);
              if (n !== null && !Number.isNaN(n)) {
                const f = toInputString(n);
                if (f !== value) onChange(f);
              }
            }}
          />
          {unit && <span className="input-unit">{unit}</span>}
        </div>
        {addon}
      </div>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
