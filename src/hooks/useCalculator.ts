import { useCallback, useMemo, useState } from 'react';
import { TARIFFS } from '../data/tariffs';
import { calculate } from '../lib/calculator';
import { onlyDigits } from '../lib/format';
import type { FormState, TariffId } from '../types';

export const MAX_HOUSEHOLDS = 50;

export const DEFAULT_FORM: FormState = {
  mode: 'moneyToKwh',
  amountDigits: '',
  kwhDigits: '',
  vatIncluded: true,
  vatPreset: '8',
  customVat: '',
  households: 1,
  tariffId: 'new5',
};

/** Đọc tham số URL để chia sẻ liên kết: ?amount=1500000&kwh=300&tariff=old6&households=2&vat=10&vatIncluded=0 */
function formFromUrl(): FormState {
  const f = { ...DEFAULT_FORM };
  if (typeof window === 'undefined') return f;
  const q = new URLSearchParams(window.location.search);
  const amount = onlyDigits(q.get('amount') ?? '');
  const kwh = onlyDigits(q.get('kwh') ?? '');
  if (amount) f.amountDigits = amount.slice(0, 12);
  if (kwh) f.kwhDigits = kwh.slice(0, 7);
  if (q.get('mode') === 'kwh' || (kwh && !amount)) f.mode = 'kwhToMoney';
  const tariff = q.get('tariff');
  if (tariff === 'old6' || tariff === 'new5') f.tariffId = tariff as TariffId;
  const hh = Number(q.get('households'));
  if (Number.isInteger(hh) && hh >= 1) f.households = Math.min(hh, MAX_HOUSEHOLDS);
  const vat = q.get('vat');
  if (vat === '10' || vat === '8') f.vatPreset = vat;
  else if (vat) {
    f.vatPreset = 'custom';
    f.customVat = vat;
  }
  if (q.get('vatIncluded') === '0') f.vatIncluded = false;
  return f;
}

export function parseVat(form: FormState): { rate: number; error: string | null } {
  if (form.vatPreset === '8') return { rate: 8, error: null };
  if (form.vatPreset === '10') return { rate: 10, error: null };
  const raw = form.customVat.trim().replace(',', '.');
  if (raw === '') return { rate: 0, error: 'Nhập mức thuế (0 – 100%)' };
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 100) return { rate: 0, error: 'Thuế VAT phải từ 0 đến 100%' };
  return { rate: n, error: null };
}

export function useCalculator() {
  const [form, setForm] = useState<FormState>(formFromUrl);

  const update = useCallback((patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch })), []);

  const tariff = TARIFFS[form.tariffId];
  const { rate: vatRate, error: vatError } = parseVat(form);
  const value = Number(form.mode === 'moneyToKwh' ? form.amountDigits || 0 : form.kwhDigits || 0);

  const result = useMemo(
    () =>
      vatError
        ? null
        : calculate({
            mode: form.mode,
            value,
            vatIncluded: form.vatIncluded,
            vatRatePercent: vatRate,
            households: form.households,
            tariff,
          }),
    [form.mode, value, form.vatIncluded, vatRate, vatError, form.households, tariff],
  );

  return { form, setForm, update, tariff, vatRate, vatError, value, result };
}
