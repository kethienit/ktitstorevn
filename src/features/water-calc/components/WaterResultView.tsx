import { AlertTriangle, BarChart3, Droplets, Lightbulb, QrCode, Table2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardTitle } from '../../../components/ui/Card';
import { formatDec2, formatInt, formatNum, formatVnd } from '../../../lib/format';
import type { WaterCalcResult, WaterMode, WaterRegion } from '../lib/waterCalculator';

const WATER_TIER_COLORS = ['#0EA5E9', '#2563EB', '#F59E0B', '#EF4444'];
const tierColor = (idx: number) => WATER_TIER_COLORS[Math.min(idx - 1, WATER_TIER_COLORS.length - 1)];

interface Props {
  mode: WaterMode;
  region: WaterRegion;
  result: WaterCalcResult;
}

export function WaterResultView({ mode, region, result }: Props) {
  const isReverse = mode === 'moneyToM3';
  const envLabel = region === 'hcm' ? 'Phí thoát nước' : 'Phí BVMT';

  return (
    <div className="space-y-5 lg:space-y-6">
      {result.noQuotaWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Chưa đăng ký định mức nhân khẩu (0 người):</strong> Theo quy định SAWACO, toàn bộ lượng nước tiêu thụ
            đang được tính ở đơn giá bậc cao nhất (<strong>14.400 đ/m³</strong> chưa thuế phí). Hãy đăng ký định mức với
            công ty cấp nước để tiết kiệm hơn 50% chi phí.
          </span>
        </div>
      )}

      {/* Thẻ kết quả nổi bật */}
      <section
        aria-live="polite"
        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="h-1 bg-gradient-to-r from-sky-500 via-blue-600 to-cyan-400" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isReverse ? 'Số khối nước ước tính' : 'Tổng tiền nước phải thanh toán'}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
              style={{
                background: `${tierColor(result.currentTier)}1A`,
                color: tierColor(result.currentTier),
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: tierColor(result.currentTier) }} />
              Bậc {result.currentTier}/{result.totalTiers}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
              <Droplets className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              {isReverse ? (
                <>
                  <div className="num flex items-baseline gap-2 text-4xl font-extrabold leading-none tracking-tight text-sky-600 dark:text-sky-400">
                    <span className="text-2xl opacity-75">≈</span>
                    {formatInt(result.totalM3)}
                    <span className="text-xl font-semibold text-slate-400">m³</span>
                  </div>
                  <div className="num mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    Chính xác: <strong className="text-slate-800 dark:text-slate-100">{formatDec2(result.totalM3)} m³</strong>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={`num font-extrabold leading-tight tracking-tight text-sky-600 dark:text-sky-400 sm:leading-none ${
                      result.totalPayment >= 1_000_000_000
                        ? 'text-xl sm:text-3xl'
                        : 'text-3xl sm:text-4xl'
                    }`}
                  >
                    {formatVnd(result.totalPayment)}
                  </div>
                  <div className="num mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    Cho <strong className="text-slate-800 dark:text-slate-100">{formatNum(result.totalM3, 2)} m³</strong> nước tiêu thụ
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3 thẻ phụ tách bạch + Bình quân */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tiền nước sạch</div>
              <div className="num mt-1 whitespace-nowrap text-xs font-bold sm:text-sm">{formatVnd(result.baseWaterCost)}</div>
            </div>
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Thuế GTGT</div>
              <div className="num mt-1 whitespace-nowrap text-xs font-bold sm:text-sm">{formatVnd(result.totalVat)}</div>
              {result.envVat > 0 && (
                <div className="num mt-0.5 flex flex-wrap gap-x-1 text-[10px] text-slate-400">
                  <span className="whitespace-nowrap">Nước {formatVnd(result.waterVat)}</span>
                  <span>+</span>
                  <span className="whitespace-nowrap">TN {formatVnd(result.envVat)}</span>
                </div>
              )}
            </div>
            <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{envLabel}</div>
              <div className="num mt-1 whitespace-nowrap text-xs font-bold sm:text-sm">{formatVnd(result.envFee)}</div>
            </div>
            <div className="min-w-0 rounded-xl bg-sky-50/70 p-3 dark:bg-sky-500/10">
              <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">Bình quân / m³</div>
              <div className="num mt-1 whitespace-nowrap text-xs font-bold text-sky-700 dark:text-sky-300 sm:text-sm">
                {formatVnd(result.avgPricePerM3)}
              </div>
              <div className="text-[10px] text-slate-400">Đã gồm thuế phí</div>
            </div>
          </div>

          {result.totalPayment > 0 && (
            <div className="mt-4">
              <Link
                to={`/tao-ma-vietqr?amount=${Math.round(result.totalPayment)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
              >
                <QrCode className="h-4 w-4" />
                Tạo mã VietQR thanh toán ({formatVnd(result.totalPayment)})
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Thanh tỷ trọng ngang + Gợi ý tiết kiệm */}
      <Card className="space-y-4">
        <CardTitle icon={<BarChart3 className="h-4 w-4" />}>Phân bổ chi phí theo bậc nước</CardTitle>

        <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
          {result.tiers
            .filter((t) => t.sharePercent > 0)
            .map((t) => (
              <div
                key={t.index}
                className="h-full transition-all duration-500"
                style={{ width: `${t.sharePercent}%`, background: tierColor(t.index) }}
                title={`Bậc ${t.index}: ${formatNum(t.sharePercent, 1)}%`}
              />
            ))}
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {result.tiers.map((t) => (
            <span
              key={t.index}
              className={`num inline-flex items-center gap-1.5 ${t.usedM3 > 0 ? '' : 'opacity-45'}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t.index) }} />
              <strong>Bậc {t.index}:</strong> {formatNum(t.sharePercent, 1)}%
            </span>
          ))}
        </div>

        {result.isAtHighestTier && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>Gợi ý tiết kiệm:</strong> Lượng nước của bạn đã chạm <strong>bậc giá cao nhất</strong> (
              {formatInt(result.tiers[result.tiers.length - 1].unitPrice)} đ/m³ gốc). Hãy kiểm tra rò rỉ bồn cầu, vòi
              nước hoặc đăng ký bổ sung đủ nhân khẩu lưu trú (tại TP.HCM) để hạ bậc giá hiệu quả.
            </span>
          </div>
        )}
      </Card>

      {/* Bảng phân rã chi tiết từng bậc */}
      <Card>
        <CardTitle icon={<Table2 className="h-4 w-4" />}>Chi tiết từng bậc nước</CardTitle>

        {/* Desktop */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="num w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-right font-bold uppercase text-slate-500 dark:border-gray-800 dark:text-slate-400">
                <th className="py-2.5 pr-2 text-left">Bậc</th>
                <th className="px-2 py-2.5 text-left">Định mức (m³)</th>
                <th className="px-2 py-2.5">Tiêu thụ (m³)</th>
                <th className="px-2 py-2.5">Đơn giá gốc</th>
                <th className="px-2 py-2.5">Thành tiền gốc</th>
                <th className="py-2.5 pl-2">Tỷ trọng</th>
              </tr>
            </thead>
            <tbody>
              {result.tiers.map((t) => {
                const used = t.usedM3 > 1e-9;
                const rangeText = t.to === null ? `Trên ${t.from - 1}` : `${t.from} – ${t.to}`;
                return (
                  <tr
                    key={t.index}
                    className={`border-b border-slate-100 dark:border-gray-800/70 ${
                      used ? '' : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    <td className="py-2.5 pr-2 text-left font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t.index) }} />
                        Bậc {t.index}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-left">{t.from === 0 && t.to === null ? 'Tất cả' : rangeText}</td>
                    <td className="px-2 py-2.5 text-right font-semibold">{formatDec2(t.usedM3)}</td>
                    <td className="px-2 py-2.5 text-right">{formatInt(t.unitPrice)} đ</td>
                    <td className="px-2 py-2.5 text-right font-semibold">{formatVnd(t.baseAmount)}</td>
                    <td className="py-2.5 pl-2 text-right">{formatNum(t.sharePercent, 1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile */}
        <ul className="num space-y-2 sm:hidden">
          {result.tiers.map((t) => (
            <li
              key={t.index}
              className={`rounded-xl border border-slate-100 p-3 text-xs dark:border-gray-800 ${
                t.usedM3 > 1e-9 ? '' : 'opacity-45'
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t.index) }} />
                  Bậc {t.index} ({t.to === null ? (t.from === 0 ? 'Tất cả' : `>${t.from - 1} m³`) : `${t.from}–${t.to} m³`})
                </span>
                <span>{formatVnd(t.baseAmount)}</span>
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                <span>
                  {formatDec2(t.usedM3)} m³ × {formatInt(t.unitPrice)} đ
                </span>
                <span>{formatNum(t.sharePercent, 1)}%</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
