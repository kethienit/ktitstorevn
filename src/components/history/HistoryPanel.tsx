import { Banknote, Gauge, History, Trash2 } from 'lucide-react';
import { TARIFFS } from '../../data/tariffs';
import type { HistoryEntry } from '../../hooks/useHistory';
import { formatInt, formatVnd, groupThousands, timeAgo } from '../../lib/format';
import { Card, CardTitle } from '../ui/Card';

interface Props {
  entries: HistoryEntry[];
  onSelect: (e: HistoryEntry) => void;
  onClear: () => void;
}

export function HistoryPanel({ entries, onSelect, onClear }: Props) {
  return (
    <Card>
      <CardTitle
        icon={<History className="h-4 w-4" />}
        action={
          entries.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa lịch sử
            </button>
          )
        }
      >
        Lịch sử gần đây
      </CardTitle>
      {entries.length === 0 ? (
        <p className="text-sm text-slate-400 dark:text-slate-500">Các lần tính gần nhất (tối đa 5) sẽ hiển thị ở đây.</p>
      ) : (
        <ul className="-mx-2 space-y-1">
          {entries.map((e) => {
            const money = e.form.mode === 'moneyToKwh';
            const Icon = money ? Banknote : Gauge;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onSelect(e)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-800"
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${money ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400' : 'bg-amber-50 text-amber-500 dark:bg-amber-400/10 dark:text-amber-400'}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="num block truncate text-sm font-semibold">
                      {money ? `${groupThousands(e.form.amountDigits)} đ → ${formatInt(e.kwh)} kWh` : `${groupThousands(e.form.kwhDigits)} kWh → ${formatVnd(e.total)}`}
                    </span>
                    <span className="block truncate text-xs text-slate-400 dark:text-slate-500">
                      {TARIFFS[e.form.tariffId].shortName} · {e.form.households} hộ · {timeAgo(e.timestamp)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
