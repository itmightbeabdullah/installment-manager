import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import type { FieldDef } from '../config';
import { useI18n } from '../i18n';
import { asPhoneString, sanitizeText } from '../api/sanitize';

export type FormValues = Record<string, string | number>;

/**
 * One generic form renderer, driven by a field list from config.ts.
 * - Computed columns are shown as read-only text, never typed.
 * - Text fields are sanitized (formula-injection guard) on submit.
 * - Phone/CNIC (tel/text) stay strings — never Number().
 * - Number fields convert to Number on submit; empty → 0.
 */
export function FieldForm({
  fields,
  initial,
  submitLabel,
  onSubmit,
}: {
  fields: FieldDef[];
  initial?: Record<string, string | number>;
  submitLabel: string;
  onSubmit: (values: FormValues) => void;
}) {
  const { L } = useI18n();
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of fields) {
      if (f.computed) continue;
      const init = initial?.[f.key];
      v[f.key] = init === undefined || init === null ? '' : String(init);
    }
    return v;
  });

  const set = (key: string, val: string) => setValues((prev) => ({ ...prev, [key]: val }));

  const submit = () => {
    const out: FormValues = {};
    for (const f of fields) {
      if (f.computed) continue;
      const raw = values[f.key] ?? '';
      if (f.type === 'number') {
        out[f.key] = raw === '' ? 0 : Number(raw);
      } else if (f.type === 'tel') {
        out[f.key] = asPhoneString(raw);
      } else {
        out[f.key] = sanitizeText(raw);
      }
    }
    onSubmit(out);
  };

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="form-grid">
        {fields.map((f) => {
          if (f.computed) return null;
          const label = L(f.labelEn, f.labelUr) + (f.required ? ' *' : '');
          return (
            <label className="field" key={f.key}>
              <span className="field-label">{label}</span>
              {f.type === 'select' ? (
                <select
                  className="input"
                  value={values[f.key] ?? ''}
                  required={f.required}
                  onChange={(e) => set(f.key, e.target.value)}
                >
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'tel' ? 'tel' : 'text'}
                  value={values[f.key] ?? ''}
                  required={f.required}
                  min={f.type === 'number' ? 0 : undefined}
                  step={f.type === 'number' ? 'any' : undefined}
                  inputMode={f.type === 'tel' ? 'tel' : undefined}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              )}
            </label>
          );
        })}
      </div>
      <div>
        <Button label={submitLabel} variant="primary" type="submit" />
      </div>
    </form>
  );
}
