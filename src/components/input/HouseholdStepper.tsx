import { Minus, Plus, Users } from 'lucide-react';
import { FieldLabel } from '../ui/Card';

interface Props {
  value: number;
  max: number;
  onChange: (n: number) => void;
}

const stepBtn =
  'grid h-10 w-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-300 dark:hover:bg-gray-700 dark:hover:text-blue-400';

export function HouseholdStepper({ value, max, onChange }: Props) {
  const set = (n: number) => onChange(Math.min(max, Math.max(1, Math.floor(n) || 1)));
  return (
    <div>
      <FieldLabel htmlFor="households" hint={value > 1 ? `Định mức mỗi bậc × ${value}` : 'Định mức gốc'}>
        Số hộ dùng chung công tơ
      </FieldLabel>
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800">
        <button type="button" className={stepBtn} onClick={() => set(value - 1)} disabled={value <= 1} aria-label="Giảm số hộ">
          <Minus className="h-4 w-4" />
        </button>
        <div className="flex flex-1 items-center justify-center gap-2">
          <Users className="h-4 w-4 text-slate-400" />
          <input
            id="households"
            type="text"
            inputMode="numeric"
            value={value}
            onChange={(e) => set(Number(e.target.value.replace(/\D/g, '')))}
            className="num w-10 bg-transparent text-center text-base font-semibold focus:outline-none"
          />
          <span className="text-sm text-slate-500 dark:text-slate-400">hộ</span>
        </div>
        <button type="button" className={stepBtn} onClick={() => set(value + 1)} disabled={value >= max} aria-label="Tăng số hộ">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
