import { Building2, Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FieldLabel } from '../../../components/ui/Card';
import { BANKS, POPULAR_BANKS, bankLogoUrl, type BankInfo } from '../data/banks';
import { removeVietnameseTones } from '../lib/vietqrPayload';

interface Props {
  value: BankInfo;
  onChange: (bank: BankInfo) => void;
}

export function BankCombobox({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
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
    if (!q) return BANKS;
    return BANKS.filter((b) => {
      const hay = removeVietnameseTones(`${b.code} ${b.shortName} ${b.name} ${b.bin} ${b.aliases ?? ''}`).toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  return (
    <div ref={wrapRef} className="space-y-2.5">
      <FieldLabel hint={`BIN ${value.bin}`}>Ngân hàng thụ hưởng</FieldLabel>

      {/* 6 ngân hàng phổ biến chọn nhanh 1 chạm */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {POPULAR_BANKS.map((b) => {
          const active = b.code === value.code;
          return (
            <button
              key={b.code}
              type="button"
              onClick={() => {
                onChange(b);
                setOpen(false);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm dark:border-blue-500 dark:bg-blue-500'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
              }`}
            >
              {!active && <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />}
              {b.shortName}
            </button>
          );
        })}
      </div>

      {/* Nút mở danh sách 48 ngân hàng có tìm kiếm */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-left transition-colors hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:hover:border-gray-600"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200/80 bg-white px-1.5 py-1 dark:border-gray-700">
              <img
                src={bankLogoUrl(value)}
                alt={value.shortName}
                className="max-h-full max-w-full object-contain"
              />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">
                {value.shortName} ({value.code})
              </span>
              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{value.name}</span>
            </span>
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900">
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-gray-800">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên ngân hàng, mã tắt (VCB, MB, BIDV) hoặc BIN..."
                className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <ul className="max-h-64 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <li className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                  <Building2 className="h-4 w-4" /> Không tìm thấy ngân hàng phù hợp
                </li>
              ) : (
                filtered.map((b) => {
                  const selected = b.code === value.code;
                  return (
                    <li key={b.bin}>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(b);
                          setOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                            : 'hover:bg-slate-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="grid h-8 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200/70 bg-white px-1 py-0.5">
                            <img
                              src={bankLogoUrl(b)}
                              alt={b.shortName}
                              loading="lazy"
                              className="max-h-full max-w-full object-contain"
                            />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {b.shortName}{' '}
                              <span className="num text-xs font-normal text-slate-400">· {b.bin}</span>
                            </span>
                            <span className="block truncate text-xs text-slate-400">{b.name}</span>
                          </span>
                        </span>
                        {selected && <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
