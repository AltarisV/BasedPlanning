import { useState, type ComponentProps, type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';

export function IconButton({ icon: Icon, label, children, className = '', ...props }:
  ComponentProps<'button'> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" className={`icon-btn ${className}`} title={label} aria-label={label} {...props}>
      <Icon aria-hidden="true" size={19} strokeWidth={1.85} />{children}
    </button>
  );
}

export function MeasureField({ label, value, onCommit, min, placeholder, disabled, unit = 'cm', optional = false }: {
  label: string; value?: number; onCommit: (v: number) => void; min?: number; placeholder?: string;
  disabled?: boolean; unit?: string; optional?: boolean;
}) {
  // Draft text exists only while typing. Drag, undo and imports always supply the current value.
  const [draft, setDraft] = useState<string | null>(null);
  const display = value === undefined ? '' : String(Number(value.toFixed(2)));
  return (
    <label className="field">{label}
      <span className="unit-input">
        <input type="number" step="any" min={min} disabled={disabled} placeholder={placeholder}
          value={draft ?? display} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') { e.stopPropagation(); setDraft(null); }
          }}
          onBlur={e => {
            if (draft === null) return;
            const next = e.target.valueAsNumber;
            if (draft === '' && optional && !e.target.validity.badInput) onCommit(NaN);
            else if (e.target.validity.valid && Number.isFinite(next) && draft !== display) onCommit(next);
            setDraft(null);
          }} />
        <small>{unit}</small>
      </span>
    </label>
  );
}

export function Switch({ label, checked, onChange, disabled }: {
  label: ReactNode; checked: boolean; onChange: () => void; disabled?: boolean;
}) {
  return <label className="switch-row">{label}
    <input type="checkbox" role="switch" checked={checked} onChange={onChange} disabled={disabled} />
  </label>;
}
