import type { Mode, VatPreset } from '../../types';
import { FieldLabel } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';

interface Props {
  mode: Mode;
  vatIncluded: boolean;
  vatPreset: VatPreset;
  customVat: string;
  error: string | null;
  onChange: (patch: { vatIncluded?: boolean; vatPreset?: VatPreset; customVat?: string }) => void;
}

const presetBtn = (active: boolean) =>
  `num min-h-[40px] flex-1 rounded-lg px-3 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
    active
      ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
  }`;

export function VatOptions({ mode, vatIncluded, vatPreset, customVat, error, onChange }: Props) {
  return (
    <div className="space-y-4">
      {mode === 'moneyToKwh' && (
        <div>
          <FieldLabel>Số tiền nhập vào</FieldLabel>
          <SegmentedControl<'yes' | 'no'>
            ariaLabel="Số tiền đã gồm VAT hay chưa"
            size="sm"
            value={vatIncluded ? 'yes' : 'no'}
            onChange={(v) => onChange({ vatIncluded: v === 'yes' })}
            options={[
              { value: 'yes', label: 'Đã gồm VAT' },
              { value: 'no', label: 'Chưa gồm VAT' },
            ]}
          />
        </div>
      )}

      <div>
        <FieldLabel htmlFor="custom-vat">Thuế VAT</FieldLabel>
        <div role="radiogroup" aria-label="Mức thuế VAT" className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800">
          {(['8', '10'] as const).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={vatPreset === p} onClick={() => onChange({ vatPreset: p })} className={presetBtn(vatPreset === p)}>
              {p}%
            </button>
          ))}
          <div
            className={`relative flex min-h-[40px] flex-[1.4] items-center rounded-lg transition-all ${
              vatPreset === 'custom' ? 'bg-white shadow-sm ring-1 ring-blue-500/40 dark:bg-gray-700' : ''
            }`}
          >
            <input
              id="custom-vat"
              type="text"
              inputMode="decimal"
              placeholder="Tùy chỉnh"
              value={customVat}
              onFocus={() => onChange({ vatPreset: 'custom' })}
              onChange={(e) => onChange({ vatPreset: 'custom', customVat: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) })}
              aria-invalid={!!error}
              className="num w-full bg-transparent px-3 pr-7 text-center text-sm font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200 dark:placeholder:text-slate-500"
            />
            <span className="pointer-events-none absolute right-3 text-sm text-slate-400">%</span>
          </div>
        </div>
        {error && vatPreset === 'custom' && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
      </div>
    </div>
  );
}
