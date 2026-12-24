import { Compass, Info, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import packageJson from '../../../package.json';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { ContactIconGroup } from '../ui/ContactIcons';

export function SiteFooter() {
  const { activeTools, siteConfig, syncing, refresh } = useRemoteConfig();
  return (
    <footer className="mt-14 border-t border-slate-200/80 bg-white/70 pb-24 pt-10 text-sm text-slate-500 dark:border-gray-800/80 dark:bg-gray-900/50 dark:text-slate-400 lg:pb-10">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="ktit-nav-logo grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-amber-500 text-xs font-extrabold text-white">
              KT
            </span>
            <span className="text-base font-bold text-slate-900 dark:text-white">{SITE_CONFIG.name}</span>
          </div>
          <p className="mt-2.5 max-w-md text-xs leading-relaxed">{SITE_CONFIG.description}</p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> {SITE_CONFIG.warrantyBadge}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
            Công cụ &amp; Dịch vụ
          </h3>
          <p className="mt-3 text-xs">Rê chuột lên biểu tượng để xem tên công cụ</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link
              to="/"
              title="Trang chủ – Kho công cụ"
              aria-label="Trang chủ – Kho công cụ"
              className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-600 hover:text-white dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-blue-500 dark:hover:text-white"
            >
              <Compass className="h-5 w-5" />
            </Link>

            {activeTools.map((t) => {
              const Icon = t.icon;
              if (t.externalUrl) {
                return (
                  <a
                    key={t.slug}
                    href={t.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={t.title}
                    aria-label={t.title}
                    style={{ background: `${t.accent}1A`, color: t.accent }}
                    className="grid h-10 w-10 place-items-center rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-blue-500/40"
                  >
                    <Icon className="h-5 w-5" />
                  </a>
                );
              }
              return (
                <Link
                  key={t.slug}
                  to={`/${t.slug}`}
                  title={t.title}
                  aria-label={t.title}
                  style={{ background: `${t.accent}1A`, color: t.accent }}
                  className="grid h-10 w-10 place-items-center rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-blue-500/40"
                >
                  <Icon className="h-5 w-5" />
                </Link>
              );
            })}

            <Link
              to="/gioi-thieu"
              title="Giới thiệu & Bảo hành"
              aria-label="Giới thiệu & Bảo hành"
              className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:text-white dark:bg-gray-800 dark:text-slate-300 dark:hover:bg-slate-600 dark:hover:text-white"
            >
              <Info className="h-5 w-5" />
            </Link>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
            Liên hệ hỗ trợ
          </h3>
          <p className="mt-3 text-xs">Giờ làm việc: {siteConfig.contacts.supportHours}</p>
          <div className="mt-3">
            <ContactIconGroup />
          </div>
        </div>
      </div>

      <div className="mx-auto mt-8 flex max-w-[1200px] flex-wrap items-center justify-center gap-3 border-t border-slate-100 px-4 pt-5 text-center text-xs text-slate-400 dark:border-gray-800 sm:px-6">
        <span>
          © {new Date().getFullYear()} {SITE_CONFIG.name}. Nền tảng công cụ tiện ích &amp; sản phẩm số.
        </span>
        <span
          title={`Phiên bản ${SITE_CONFIG.name} v${packageJson.version}`}
          className="num inline-flex items-center rounded-full border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400"
        >
          v{packageJson.version}
        </span>
        <button
          type="button"
          onClick={refresh}
          disabled={syncing}
          title="Đồng bộ lại cấu hình từ Google Sheet"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-blue-600 disabled:opacity-50 dark:hover:bg-gray-800 dark:hover:text-blue-400"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Đang đồng bộ...' : 'Làm mới cấu hình'}
        </button>
      </div>
    </footer>
  );
}
