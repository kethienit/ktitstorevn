import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { groupThousands, onlyDigits } from '../../lib/format';

interface Props {
  id: string;
  digits: string;
  onChange: (digits: string) => void;
  onCommit?: () => void;
  suffix: string;
  placeholder?: string;
  maxDigits?: number;
  ariaLabel?: string;
  size?: 'md' | 'lg';
}

/** Vị trí con trỏ trong chuỗi đã định dạng sau `digitCount` chữ số */
function caretAfterDigits(formatted: string, digitCount: number) {
  if (digitCount <= 0) return 0;
  let count = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) count++;
    if (count === digitCount) return i + 1;
  }
  return formatted.length;
}

/**
 * Ô nhập số nguyên dương có tự động chèn dấu chấm phân cách hàng nghìn,
 * giữ nguyên vị trí con trỏ, chặn số âm/ký tự chữ, hỗ trợ dán chuỗi bất kỳ.
 */
export function CurrencyInput({
  id,
  digits,
  onChange,
  onCommit,
  suffix,
  placeholder = '0',
  maxDigits = 12,
  ariaLabel,
  size = 'lg',
}: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const formatted = groupThousands(digits);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && pendingCaret.current !== null && document.activeElement === el) {
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
    }
    pendingCaret.current = null;
  });

  const apply = (rawValue: string, caret: number) => {
    const digitsBefore = rawValue.slice(0, caret).replace(/\D/g, '').length;
    const rawDigits = rawValue.replace(/\D/g, '');
    // số 0 ở đầu bị bỏ đi → điều chỉnh số chữ số đứng trước con trỏ
    const leadingZeros = rawDigits.length - rawDigits.replace(/^0+/, '').length;
    let next = onlyDigits(rawValue);
    if (next === '0') next = '';
    next = next.slice(0, maxDigits);
    const adjusted = Math.min(Math.max(0, digitsBefore - leadingZeros), next.length);
    pendingCaret.current = caretAfterDigits(groupThousands(next), adjusted);
    onChange(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (['-', '+', 'e', 'E'].includes(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter') {
      onCommit?.();
      return;
    }
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: end, value } = el;
    if (s === null || s !== end) return;
    // Xóa "xuyên qua" dấu chấm phân cách
    if (e.key === 'Backspace' && s > 0 && value[s - 1] === '.') {
      e.preventDefault();
      apply(value.slice(0, s - 2) + value.slice(s - 1), s - 2);
    } else if (e.key === 'Delete' && value[s] === '.') {
      e.preventDefault();
      apply(value.slice(0, s + 1) + value.slice(s + 2), s + 1);
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!text) return;
    e.preventDefault();
    const el = e.currentTarget;
    const s = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? s;
    // Bỏ phần thập phân kiểu "1.500.000,00" hoặc "1500000.50"
    const cleaned = text.trim().replace(/[,.]\d{1,2}$/, '').replace(/\D/g, '');
    const newValue = el.value.slice(0, s) + cleaned + el.value.slice(end);
    apply(newValue, s + cleaned.length);
  };

  return (
    <div className="group relative">
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={formatted}
        onChange={(e) => apply(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={onCommit}
        className={`num w-full border-2 border-slate-200 bg-slate-50 font-semibold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-300 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800/60 dark:text-white dark:placeholder:text-gray-600 dark:hover:border-gray-600 dark:focus:border-blue-500 dark:focus:bg-gray-800 ${
          size === 'md' ? 'rounded-xl py-2.5 pl-3.5 pr-11 text-lg' : 'rounded-2xl py-4 pl-5 pr-16 text-[28px]'
        }`}
      />
      <span
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-semibold text-slate-400 dark:text-slate-500 ${
          size === 'md' ? 'right-3.5 text-sm' : 'right-5 text-lg'
        }`}
      >
        {suffix}
      </span>
    </div>
  );
}
