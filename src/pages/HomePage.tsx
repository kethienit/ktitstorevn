import { ArrowRight, Clock, QrCode, Search, ShieldCheck, ShoppingBag, Sparkles, Star, Wrench, X, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/ui/SeoHead';
import { CATEGORY_ORDER, PRODUCT_CATEGORIES } from '../data/products';
import { SITE_CONFIG } from '../data/siteConfig';
import { useRemoteConfig } from '../hooks/useRemoteConfig';
import { useSheetProducts } from '../hooks/useSheetProducts';
import { formatInt } from '../lib/format';
import type { ResolvedTool } from '../lib/remoteConfig';
import { TOOL_CATEGORIES, type ToolCategoryId } from '../registry/tools';

interface Props {
  isPinned: (slug: string) => boolean;
  onTogglePin: (slug: string) => void;
}

function ToolCard({
  tool,
  pinned,
  onTogglePin,
}: {
  tool: ResolvedTool;
  pinned: boolean;
  onTogglePin: (slug: string) => void;
}) {
  const Icon = tool.icon;
  const ready = tool.status === 'active';
  const maintenance = tool.status === 'maintenance';
  const cat = TOOL_CATEGORIES[tool.category];

  const inner = (
    <div
      className={`group relative flex h-full flex-col justify-between rounded-2xl border p-5 transition-all ${
        ready
          ? 'border-slate-200 bg-white shadow-sm hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500/50'
          : 'border-dashed border-slate-200 bg-slate-50/70 opacity-80 dark:border-gray-800 dark:bg-gray-900/40'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-transform group-hover:scale-105"
            style={{ background: `${tool.accent}1A`, color: tool.accent }}
          >
            <Icon className="h-6 w-6" />
          </div>

          <div className="flex items-center gap-1.5">
            {tool.badge && ready && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                {tool.badge}
              </span>
            )}
            {maintenance && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                <Wrench className="h-3 w-3" /> Đang bảo trì
              </span>
            )}
            {!ready && !maintenance && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-gray-800 dark:text-slate-400">
                <Clock className="h-3 w-3" /> Sắp ra mắt
              </span>
            )}
            {ready && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTogglePin(tool.slug);
                }}
                aria-label={pinned ? 'Bỏ ghim công cụ' : 'Ghim công cụ'}
                title={pinned ? 'Bỏ ghim' : 'Ghim lên yêu thích'}
                className={`rounded-lg p-1.5 transition-colors ${
                  pinned
                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-400/10'
                    : 'text-slate-300 hover:bg-slate-100 hover:text-amber-500 dark:text-gray-600 dark:hover:bg-gray-800'
                }`}
              >
                <Star className="h-4 w-4" fill={pinned ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {cat.label}
          </span>
          <h3 className="mt-1 text-base font-bold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
            {tool.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{tool.description}</p>
        </div>
      </div>

      {ready && (
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-blue-600 dark:border-gray-800 dark:text-blue-400">
          <span>Mở công cụ</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div>
      )}
    </div>
  );

  if (ready && tool.externalUrl) {
    return (
      <a
        href={tool.externalUrl}
        target="_blank"
        rel="noreferrer"
        className="block h-full focus:outline-none"
      >
        {inner}
      </a>
    );
  }

  return ready || maintenance ? (
    <Link to={`/${tool.slug}`} className="block h-full focus:outline-none">
      {inner}
    </Link>
  ) : (
    <div className="h-full">{inner}</div>
  );
}

export default function HomePage({ isPinned, onTogglePin }: Props) {
  const { products, source } = useSheetProducts();
  const { visibleTools, siteConfig } = useRemoteConfig();
  const [category, setCategory] = useState<'all' | ToolCategoryId>('all');
  const [query, setQuery] = useState('');

  const filteredTools = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return visibleTools.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!kw) return true;
      return `${t.title} ${t.description} ${t.keywords}`.toLowerCase().includes(kw);
    });
  }, [category, query, visibleTools]);

  const readyList = useMemo(() => {
    const items = filteredTools.filter((t) => t.status === 'active');
    return [...items].sort((a, b) => Number(isPinned(b.slug)) - Number(isPinned(a.slug)));
  }, [filteredTools, isPinned]);

  const upcomingList = useMemo(
    () => filteredTools.filter((t) => t.status === 'coming_soon' || t.status === 'maintenance'),
    [filteredTools],
  );

  // Thống kê trực tiếp từ danh sách sản phẩm đồng bộ Google Sheet
  const categoryHighlights = useMemo(() => {
    return CATEGORY_ORDER.map((id) => {
      const items = products.filter((p) => p.category === id);
      const prices = items.filter((p) => p.price !== null).map((p) => p.price as number);
      const minPrice = prices.length > 0 ? Math.min(...prices) : null;
      return { meta: PRODUCT_CATEGORIES[id], count: items.length, minPrice };
    })
      .filter((x) => x.count > 0)
      .slice(0, 4);
  }, [products]);

  const catTabs: { id: 'all' | ToolCategoryId; label: string }[] = [
    { id: 'all', label: 'Tất cả tiện ích' },
    { id: 'store', label: TOOL_CATEGORIES.store.label },
    { id: 'utilities', label: TOOL_CATEGORIES.utilities.label },
    { id: 'finance', label: TOOL_CATEGORIES.finance.label },
  ];

  return (
    <div className="space-y-10">
      <SeoHead />

      {/* Hero Section */}
      <section className="tet-hero-card tet-card-corners relative rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <div className="tet-hero-blob-a absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl dark:bg-blue-500/15" />
          <div className="tet-hero-blob-b absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl dark:bg-amber-400/10" />
        </div>

        <div className="relative mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Sparkles className="h-3.5 w-3.5" />
            {SITE_CONFIG.name} · Tiện ích trực tuyến &amp; Dịch vụ số
          </span>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Kho Công Cụ Tiện Ích &amp; Sản Phẩm Số
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400 sm:text-base">
            Tra cứu bảng giá tài khoản số chính hãng cập nhật theo thời gian thực và sử dụng miễn phí các công cụ tính toán chuẩn xác cho đời sống hằng ngày.
          </p>

          <div className="relative mx-auto mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Bạn cần tìm công cụ gì hôm nay? (VD: tính số điện, bảng giá, VietQR...)"
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 py-3.5 pl-12 pr-10 text-sm font-medium text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800/80 dark:text-white dark:focus:border-blue-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {siteConfig.priceListUrl && /^https?:\/\//i.test(siteConfig.priceListUrl) ? (
              <a
                href={siteConfig.priceListUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:bg-blue-700"
              >
                <ShoppingBag className="h-4 w-4" />
                Xem Bảng Giá ({products.length} gói)
              </a>
            ) : (
              <Link
                to="/bang-gia"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:bg-blue-700"
              >
                <ShoppingBag className="h-4 w-4" />
                Xem Bảng Giá ({products.length} gói)
              </Link>
            )}
            <Link
              to="/tinh-so-dien"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-amber-400 hover:text-amber-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-amber-400"
            >
              <Zap className="h-4 w-4 text-amber-500" fill="currentColor" />
              Tính Số Điện (kWh)
            </Link>
            <Link
              to="/tao-ma-vietqr"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:text-emerald-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-emerald-400 dark:hover:text-emerald-400"
            >
              <QrCode className="h-4 w-4 text-emerald-500" />
              Tạo Mã VietQR Nhanh
            </Link>
          </div>
        </div>
      </section>

      {/* Khối điểm nhấn Sản phẩm số KTIT Store (cập nhật tự động từ Google Sheet) */}
      <section className="tet-featured-section tet-card-corners relative rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/60 p-5 dark:border-blue-500/20 dark:from-blue-950/30 dark:via-gray-900 dark:to-indigo-950/20 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <ShieldCheck className="h-4 w-4" /> Dịch vụ nổi bật tại {SITE_CONFIG.name}
              {source === 'live' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live Sheet
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Tài khoản &amp; Nâng cấp Chính Chủ – Bảo hành FULL-TIME
            </h2>
          </div>
          <Link
            to="/bang-gia"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            Xem chi tiết {products.length} gói sản phẩm <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {categoryHighlights.map(({ meta, count, minPrice }) => (
            <Link
              key={meta.id}
              to="/bang-gia"
              className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900/90 dark:hover:border-blue-500/50"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.accent }} />
                    <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                      {meta.shortLabel}
                    </span>
                  </span>
                  <span className="num rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                    {count} gói
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{meta.tagline}</p>
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-2.5 dark:border-gray-800">
                <span className="text-[11px] text-slate-400">Chỉ từ</span>
                <span className="num text-sm font-extrabold text-red-600 dark:text-red-400">
                  {minPrice !== null ? `${formatInt(minPrice)} đ` : 'Liên hệ'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Danh mục Kho công cụ */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">Danh mục Công cụ &amp; Tiện ích</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bấm biểu tượng ngôi sao (⭐) để ghim công cụ bạn thường dùng lên đầu
            </p>
          </div>

          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {catTabs.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-gray-900 dark:text-slate-300 dark:hover:bg-gray-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {readyList.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {readyList.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} pinned={isPinned(tool.slug)} onTogglePin={onTogglePin} />
            ))}
          </div>
        )}

        {upcomingList.length > 0 && (
          <div className="pt-3">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Đang phát triển – Sắp ra mắt trên {SITE_CONFIG.name}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {upcomingList.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} pinned={false} onTogglePin={onTogglePin} />
              ))}
            </div>
          </div>
        )}

        {readyList.length === 0 && upcomingList.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center dark:border-gray-800">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Không tìm thấy công cụ nào khớp với “{query}”.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
