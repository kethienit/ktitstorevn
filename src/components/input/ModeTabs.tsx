import { Banknote, Gauge } from 'lucide-react';
import type { Mode } from '../../types';
import { SegmentedControl } from '../ui/SegmentedControl';

export function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <SegmentedControl<Mode>
      ariaLabel="Chế độ tính"
      value={mode}
      onChange={onChange}
      options={[
        { value: 'kwhToMoney', label: 'Số điện → Tiền', icon: <Gauge className="h-4 w-4 shrink-0" /> },
        { value: 'moneyToKwh', label: 'Tiền → Số điện', icon: <Banknote className="h-4 w-4 shrink-0" /> },
      ]}
    />
  );
}
