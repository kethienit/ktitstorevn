import type { Mode, VatPreset } from '../../types';
import { FieldLabel } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SlidingTrack } from '../ui/SlidingTrack';

interface Props {
  mode: Mode;
  vatIncluded: boolean;
  vatPreset: VatPreset;
  customVat: string;
  error: string | null;
  onChange: (patch: { vatIncluded?: boolean; vatPreset?: VatPreset; customVat?: string }) => void;
}

const presetBtn = (active: boolean) =>
  `ktit-seg-btn num min-h-[38px] flex-1 px-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500${
    active ? ' is-active' : ''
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
        <SlidingTrack
          activeIndex={vatPreset === '8' ? 0 : vatPreset === '10' ? 1 : 2}
          role="radiogroup"
          ariaLabel="Mức thuế VAT"
          className="ktit-seg-track flex gap-1"
        >
          {(['8', '10'] as const).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={vatPreset === p} onClick={() => onChange({ vatPreset: p })} className={presetBtn(vatPreset === p)}>
              {p}%
            </button>
          ))}
          <div
            className={`ktit-seg-btn relative flex min-h-[38px] flex-[1.4] items-center${
              vatPreset === 'custom' ? ' is-active' : ''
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
              className="num w-full bg-transparent px-3 pr-7 text-center text-sm font-semibold text-current placeholder:text-slate-400 focus:outline-none dark:placeholder:text-slate-500"
            />
            <span className="pointer-events-none absolute right-3 text-sm opacity-70">%</span>
          </div>
        </SlidingTrack>
        {error && vatPreset === 'custom' && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
      </div>
    </div>
  );
}
