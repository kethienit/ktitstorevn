import { AlertOctagon, Clock, Coins, UserCheck, UserPlus } from 'lucide-react';
import { formatInt } from '../../../lib/format';
import type { DashboardStats } from '../types';

interface Props {
  stats: DashboardStats;
}

export function DashboardCards({ stats }: Props) {
  const cards = [
    {
      label: 'Khách hoạt động',
      value: String(stats.active),
      sub: `YTB ${stats.byTab['YTB VN'].active} · GG ${stats.byTab['GG One'].active} · O365 ${stats.byTab['Office 365'].active}`,
      icon: UserCheck,
      tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15',
    },
    {
      label: 'Slot còn trống',
      value: String(stats.empty),
      sub: `YTB ${stats.byTab['YTB VN'].empty} · GG ${stats.byTab['GG One'].empty} · O365 ${stats.byTab['Office 365'].empty}`,
      icon: UserPlus,
      tone: 'text-blue-600 dark:text-cyan-400 bg-blue-50 dark:bg-cyan-500/15',
    },
    {
      label: 'Sắp hết hạn (≤ 7 ngày)',
      value: String(stats.expiring),
      sub: `YTB ${stats.byTab['YTB VN'].expiring} · GG ${stats.byTab['GG One'].expiring} · O365 ${stats.byTab['Office 365'].expiring}`,
      icon: Clock,
      tone: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15',
    },
    {
      label: 'Đã quá hạn',
      value: String(stats.expired),
      sub: `YTB ${stats.byTab['YTB VN'].expired} · GG ${stats.byTab['GG One'].expired} · O365 ${stats.byTab['Office 365'].expired}`,
      icon: AlertOctagon,
      tone: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15',
    },
    {
      label: 'Tổng doanh thu ghi nhận',
      value: `${formatInt(stats.revenueVnd)} đ`,
      sub: `YTB ${formatInt(stats.byTab['YTB VN'].revenueVnd / 1000)}k · GG ${formatInt(stats.byTab['GG One'].revenueVnd / 1000)}k · O365 ${formatInt(stats.byTab['Office 365'].revenueVnd / 1000)}k`,
      icon: Coins,
      tone: 'ktit-admin-revenue-badge text-indigo-600 dark:text-violet-400 bg-indigo-50 dark:bg-violet-500/15',
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="cyber-pricing-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                {c.label}
              </span>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${c.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="num mt-2 text-xl font-extrabold text-slate-950 dark:text-white">
              {c.value}
            </div>
            <div className="mt-1 truncate text-[11px] font-medium text-slate-400 dark:text-zinc-500">
              {c.sub}
            </div>
          </div>
        );
      })}
    </div>
  );
}
