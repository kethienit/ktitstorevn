import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { TARIFFS, tierColor } from '../../data/tariffs';
import { formatInt } from '../../lib/format';
import type { TariffId } from '../../types';
import { FieldLabel } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';

export function TariffSelector({ value, onChange }: { value: TariffId; onChange: (id: TariffId) => void }) {
  const [open, setOpen] = useState(false);
  const tariff = TARIFFS[value];
  return (
    <div>
      <FieldLabel hint={tariff.decision}>Biểu giá điện sinh hoạt</FieldLabel>
      <SegmentedControl<TariffId>
        ariaLabel="Chọn biểu giá"
        size="sm"
        value={value}
        onChange={onChange}
        options={[
          { value: 'new5', label: TARIFFS.new5.shortName },
          { value: 'old6', label: TARIFFS.old6.shortName },
        ]}
      />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-2 flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
      >
        {open ? 'Ẩn' : 'Xem'} bảng giá · {tariff.effective}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100 text-sm dark:divide-gray-800 dark:border-gray-800">
          {tariff.tiers.map((t, i) => (
            <li key={i} className="num flex items-center justify-between px-3 py-2">
              <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ background: tierColor(i + 1) }} />
                Bậc {i + 1}
                <span className="text-slate-400">
                  {t.to === null ? `từ ${t.from} kWh` : `${t.from} – ${t.to} kWh`}
                </span>
              </span>
              <span className="font-medium">{formatInt(t.price)} đ</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
