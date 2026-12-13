import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CURRENCIES, CURRENCY_MAP, type CurrencyInfo } from '../data/currencies';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';

interface Props {
  label: string;
  value: string;
  onChange: (code: string) => void;
}

export function CurrencySelect({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current: CurrencyInfo = CURRENCY_MAP.get(value) ?? CURRENCIES[0];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = removeVietnameseTones(query).toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter((c) =>
      removeVietnameseTones(`${c.code} ${c.nameVi} ${c.symbol}`).toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition-colors hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:hover:border-gray-600"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="text-xl leading-none">{current.flag}</span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 dark:text-white">{current.code}</span>
            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{current.nameVi}</span>
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-gray-800">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mã tiền (USD, JPY, KRW...)"
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-slate-400 hover:text-slate-600">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <ul className="max-h-60 overflow-y-auto p-1.5">
            {filtered.map((c) => {
              const selected = c.code === current.code;
              return (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(c.code);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                        : 'hover:bg-slate-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="text-lg leading-none">{c.flag}</span>
                      <span className="min-w-0">
                        <span className="block font-bold">{c.code}</span>
                        <span className="block truncate text-[11px] text-slate-400">{c.nameVi}</span>
                      </span>
                    </span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
