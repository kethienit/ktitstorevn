import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATEGORY_ORDER,
  PRODUCT_CATEGORIES,
  type DigitalProduct,
  type ProductCategoryId,
} from '../../data/products';
import { SITE_CONFIG } from '../../data/siteConfig';
import { useSheetProducts } from '../../hooks/useSheetProducts';
import { formatInt } from '../../lib/format';
import { removeVietnameseTones } from '../vietqr/lib/vietqrPayload';

type ViewMode = 'table' | 'cards';
type CategoryFilter = 'all' | ProductCategoryId;

interface SpanInfo {
  nameSpan: number;
  typeSpan: number;
  noteSpan: number;
  isBlockEnd: boolean;
}

/**
 * Tái hiện 1:1 các ô gộp dọc trên Google Sheet dựa vào `nameGroup`, `typeGroup`, `noteGroup`.
 * Khi lọc/tìm kiếm làm tách rời các dòng, những dòng còn lại vẫn tự hiển thị đầy đủ nội dung.
 */
function computeSpans(rows: DigitalProduct[]): SpanInfo[] {
  const n = rows.length;
  const spans: SpanInfo[] = Array.from({ length: n }, () => ({
    nameSpan: 1,
    typeSpan: 1,
    noteSpan: 1,
    isBlockEnd: false,
  }));

  for (let i = 0; i < n; i++) {
    spans[i].isBlockEnd =
      i === n - 1 ||
      (rows[i + 1].nameGroup !== rows[i].nameGroup &&
        rows[i + 1].typeGroup !== rows[i].typeGroup &&
        rows[i + 1].noteGroup !== rows[i].noteGroup);
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].nameGroup === rows[i].nameGroup) {
      spans[j].nameSpan = 0;
      j++;
    }
    spans[i].nameSpan = j - i;
    i = j;
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].typeGroup === rows[i].typeGroup) {
      spans[j].typeSpan = 0;
      j++;
    }
    spans[i].typeSpan = j - i;
    i = j;
  }

  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && rows[j].noteGroup === rows[i].noteGroup) {
      spans[j].noteSpan = 0;
      j++;
    }
    spans[i].noteSpan = j - i;
    i = j;
  }

  return spans;
}

function formatPriceText(p: DigitalProduct) {
  return p.price === null ? (p.priceLabel ?? 'Liên hệ') : `${formatInt(p.price)} đ`;
}

function formatSyncTime(ts: number | null) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function buildQuickQrLink(p: DigitalProduct): string {
  const nameSlug = removeVietnameseTones(SITE_CONFIG.payment.accountName).toUpperCase().replace(/\s+/g, '-');
  const params = new URLSearchParams({
    bank: SITE_CONFIG.payment.bankCode,
    account: SITE_CONFIG.payment.accountNo,
    name: nameSlug,
  });
  if (p.price !== null) params.set('amount', String(p.price));
  const memo = removeVietnameseTones(`KTIT ${p.stt} ${p.name} ${p.duration}`).slice(0, 50);
  if (memo) params.set('memo', memo);
  return `/tao-ma-vietqr?${params.toString()}`;
}

export default function PricingBoard() {
  const { products, notice, source, syncing, lastSyncedAt, error, refresh } = useSheetProducts();
  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [copiedStt, setCopiedStt] = useState<number | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: products.length };
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      const catLabel = PRODUCT_CATEGORIES[p.category].label;
      const hay = `${p.stt} ${p.name} ${p.type} ${p.duration} ${p.note} ${catLabel}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, catFilter, query]);

  const spans = useMemo(() => computeSpans(filtered), [filtered]);

  const groupedByCategory = useMemo(() => {
    return CATEGORY_ORDER.map((id) => ({
      meta: PRODUCT_CATEGORIES[id],
      items: filtered.filter((p) => p.category === id),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const handleCopyOrder = async (p: DigitalProduct) => {
    const text = `Chào ${SITE_CONFIG.name}, mình muốn tư vấn/mua gói: [#${p.stt}] ${p.name} (${p.type}) – Thời hạn: ${p.duration} – Giá: ${formatPriceText(p)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStt(p.stt);
      window.setTimeout(() => setCopiedStt((cur) => (cur === p.stt ? null : cur)), 2600);
    } catch {
      /* bỏ qua nếu trình duyệt chặn clipboard */
    }
  };

  const filterTabs = useMemo(() => {
    const tabs: Array<{ id: CategoryFilter; label: string; color?: string }> = [
      { id: 'all', label: 'Tất cả sản phẩm' },
    ];
    for (const id of CATEGORY_ORDER) {
      if ((counts[id] ?? 0) > 0) {
        tabs.push({
          id,
          label: PRODUCT_CATEGORIES[id].shortLabel,
          color: PRODUCT_CATEGORIES[id].accent,
        });
      }
    }
    return tabs;
  }, [counts]);

  return (
    <div className="space-y-6">
      {/* Banner đầu bảng giá KTIT Store */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-6 text-white shadow-xl shadow-blue-600/15 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-10 h-56 w-56 rounded-full bg-sky-300/15 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                <ShieldCheck className="h-4 w-4 text-amber-300" />
                {SITE_CONFIG.warrantyBadge}
              </span>

              {/* Nhãn trạng thái đồng bộ thời gian thực từ Google Sheet */}
              <button
                type="button"
                onClick={refresh}
                disabled={syncing}
                title="Bấm để kiểm tra và cập nhật giá mới nhất từ Google Sheet ngay lập tức"
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/30 px-3 py-1 text-xs font-medium text-blue-50 backdrop-blur-sm transition-colors hover:bg-slate-950/45 disabled:opacity-75"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    error
                      ? 'bg-amber-400'
                      : source === 'live'
                        ? 'animate-pulse bg-emerald-400'
                        : 'bg-sky-300'
                  }`}
                />
                <span>
                  {syncing
                    ? 'Đang cập nhật giá...'
                    : lastSyncedAt
                      ? `Giá được cập nhật lúc ${formatSyncTime(lastSyncedAt)}`
                      : 'Giá được cập nhật tự động'}
                </span>
                <RefreshCw className={`ml-0.5 h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              BẢNG GIÁ {SITE_CONFIG.name.toUpperCase()}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-blue-100 sm:text-base">
              Cập nhật theo thời gian thực: YouTube, Netflix 4K, Spotify, ChatGPT, Gemini, Claude, Canva, CapCut, Google One, iCloud+, Office 365...
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" /> {products.length} gói dịch vụ đang mở bán
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-emerald-300" /> Hỗ trợ: {SITE_CONFIG.contacts.supportHours}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={SITE_CONFIG.contacts.zaloUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-blue-50"
            >
              <MessageCircle className="h-4 w-4" />
              Nhắn Zalo mua ngay
            </a>
          </div>
        </div>
      </div>

      {/* Cảnh báo nhẹ nếu mất mạng (vẫn hiển thị bình thường từ bản lưu đệm) */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Tạm thời chưa tải được bản mới từ Google Sheet ({error}). Đang hiển thị bảng giá lưu gần nhất.
          </span>
          <button type="button" onClick={refresh} className="shrink-0 font-bold underline">
            Thử lại
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm, lọc nhóm & chuyển chế độ xem */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm sản phẩm: ChatGPT, Youtube, Canva, Capcut, Google One, Duolingo, VPN..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800 md:flex">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Bảng tiêu chuẩn
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'cards'
                  ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Thẻ sản phẩm
            </button>
          </div>
        </div>

        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
          {filterTabs.map((tab) => {
            const active = catFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatFilter(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm dark:border-blue-500 dark:bg-blue-500'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                }`}
              >
                {tab.color && !active && <span className="h-2 w-2 rounded-full" style={{ background: tab.color }} />}
                {tab.label}
                <span
                  className={`num rounded-full px-1.5 py-0.5 text-[11px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 dark:bg-gray-700 dark:text-slate-400'
                  }`}
                >
                  {counts[tab.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast khi sao chép thông tin gói */}
      {copiedStt !== null && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:bg-emerald-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          Đã sao chép thông tin gói #{copiedStt} — dán gửi Zalo/Messenger để đặt nhanh!
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 p-10 text-center dark:border-gray-800 dark:bg-gray-900/50">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-200">Không tìm thấy gói sản phẩm phù hợp</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Thử xóa bộ lọc hoặc tìm với từ khóa khác.</p>
          <button
            type="button"
            onClick={() => {
              setCatFilter('all');
              setQuery('');
            }}
            className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Xem lại toàn bộ bảng giá
          </button>
        </div>
      ) : (
        <>
          {/* ===== CHẾ ĐỘ BẢNG TIÊU CHUẨN (Desktop md+, tái hiện đúng ô gộp từ Google Sheet) ===== */}
          {viewMode === 'table' && (
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-blue-600 text-xs font-bold uppercase tracking-wider text-white dark:bg-blue-700">
                      <th className="w-12 border-r border-blue-500/60 px-3 py-3.5 text-center">STT</th>
                      <th className="border-r border-blue-500/60 px-4 py-3.5 text-left">Tên sản phẩm</th>
                      <th className="border-r border-blue-500/60 px-4 py-3.5 text-center">Loại</th>
                      <th className="border-r border-blue-500/60 px-3 py-3.5 text-center">Thời hạn</th>
                      <th className="border-r border-red-500/60 bg-red-600 px-4 py-3.5 text-center">Giá sản phẩm</th>
                      <th className="border-r border-blue-500/60 px-3 py-3.5 text-center">Bảo hành</th>
                      <th className="border-r border-blue-500/60 px-4 py-3.5 text-center">Ghi chú</th>
                      <th className="px-3 py-3.5 text-center">Chọn mua</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p, idx) => {
                      const sp = spans[idx];
                      const cat = PRODUCT_CATEGORIES[p.category];
                      const copied = copiedStt === p.stt;
                      const borderBottom = sp.isBlockEnd
                        ? 'border-b-2 border-slate-300 dark:border-gray-700'
                        : 'border-b border-slate-200 dark:border-gray-800';

                      return (
                        <tr
                          key={`${p.stt}-${idx}`}
                          className={`transition-colors hover:bg-blue-50/40 dark:hover:bg-blue-500/5 ${borderBottom}`}
                        >
                          <td className="num border-r border-slate-200 px-3 py-3 text-center font-semibold text-slate-500 dark:border-gray-800 dark:text-slate-400">
                            {p.stt}
                          </td>

                          {sp.nameSpan > 0 && (
                            <td
                              rowSpan={sp.nameSpan}
                              className={`border-r border-slate-200 px-4 py-3 align-middle font-semibold text-slate-900 dark:border-gray-800 dark:text-slate-100 ${
                                idx + sp.nameSpan - 1 < filtered.length && spans[idx + sp.nameSpan - 1].isBlockEnd
                                  ? 'border-b-2 border-b-slate-300 dark:border-b-gray-700'
                                  : ''
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <span
                                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ background: cat.accent }}
                                  title={cat.label}
                                />
                                <div>
                                  <div>{p.name}</div>
                                  <span className="mt-0.5 inline-block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                    {cat.shortLabel}
                                  </span>
                                </div>
                              </div>
                            </td>
                          )}

                          {sp.typeSpan > 0 && (
                            <td
                              rowSpan={sp.typeSpan}
                              className={`max-w-[200px] border-r border-slate-200 px-3 py-3 text-center align-middle text-xs font-semibold text-slate-700 dark:border-gray-800 dark:text-slate-300 ${
                                idx + sp.typeSpan - 1 < filtered.length && spans[idx + sp.typeSpan - 1].isBlockEnd
                                  ? 'border-b-2 border-b-slate-300 dark:border-b-gray-700'
                                  : ''
                              }`}
                            >
                              {p.type}
                            </td>
                          )}

                          <td className="num whitespace-nowrap border-r border-slate-200 px-3 py-3 text-center font-semibold text-slate-800 dark:border-gray-800 dark:text-slate-200">
                            <div>{p.duration}</div>
                            {p.highlight && (
                              <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                                {p.highlight}
                              </span>
                            )}
                          </td>

                          <td className="num whitespace-nowrap border-r border-slate-200 bg-red-50/40 px-4 py-3 text-center text-base font-bold text-red-600 dark:border-gray-800 dark:bg-red-500/5 dark:text-red-400">
                            {formatPriceText(p)}
                          </td>

                          <td className="whitespace-nowrap border-r border-slate-200 px-3 py-3 text-center dark:border-gray-800">
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              {p.warranty}
                            </span>
                          </td>

                          {sp.noteSpan > 0 && (
                            <td
                              rowSpan={sp.noteSpan}
                              className={`max-w-[260px] border-r border-slate-200 px-4 py-3 text-center align-middle text-xs font-medium leading-relaxed text-slate-600 dark:border-gray-800 dark:text-slate-300 ${
                                idx + sp.noteSpan - 1 < filtered.length && spans[idx + sp.noteSpan - 1].isBlockEnd
                                  ? 'border-b-2 border-b-slate-300 dark:border-b-gray-700'
                                  : ''
                              }`}
                            >
                              {p.note}
                            </td>
                          )}

                          <td className="whitespace-nowrap px-3 py-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyOrder(p)}
                                title="Sao chép thông tin gói này để gửi tin nhắn mua hàng"
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                                  copied
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white dark:bg-blue-500/15 dark:text-blue-400 dark:hover:bg-blue-500 dark:hover:text-white'
                                }`}
                              >
                                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copied ? 'Đã chép' : 'Chọn gói'}
                              </button>
                              {p.price !== null && (
                                <Link
                                  to={buildQuickQrLink(p)}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Mở ảnh mã QR chuyển khoản thanh toán gói này"
                                  aria-label={`Tạo QR thanh toán gói ${p.name}`}
                                  className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15 dark:text-emerald-400 dark:hover:bg-emerald-500 dark:hover:text-white"
                                >
                                  <QrCode className="h-3.5 w-3.5" />
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== CHẾ ĐỘ THẺ SẢN PHẨM (Mobile hoặc khi chọn "Thẻ sản phẩm") ===== */}
          <div className={viewMode === 'cards' ? 'space-y-6' : 'space-y-6 md:hidden'}>
            {groupedByCategory.map(({ meta, items }) => (
              <section key={meta.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ background: meta.accent }} />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">{meta.label}</h2>
                    <span className="num rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                      {items.length}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{meta.tagline}</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((p) => {
                    const copied = copiedStt === p.stt;
                    return (
                      <div
                        key={p.stt}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-blue-300 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500/50"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="num rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-gray-800 dark:text-slate-400">
                              #{p.stt} · {p.duration}
                            </span>
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              BH {p.warranty}
                            </span>
                          </div>
                          <h3 className="mt-2.5 text-base font-bold text-slate-900 dark:text-slate-100">{p.name}</h3>
                          <p className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-400">{p.type}</p>
                          {p.note && (
                            <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-gray-800/70 dark:text-slate-300">
                              {p.note}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-gray-800">
                          <div>
                            <div className="text-[11px] text-slate-400">Giá gói</div>
                            <div className="num text-lg font-bold text-red-600 dark:text-red-400">
                              {formatPriceText(p)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {p.price !== null && (
                              <Link
                                to={buildQuickQrLink(p)}
                                target="_blank"
                                rel="noreferrer"
                                title="Mở ảnh mã QR thanh toán gói này"
                                aria-label={`Tạo QR thanh toán gói ${p.name}`}
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                              >
                                <QrCode className="h-3.5 w-3.5" /> QR
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyOrder(p)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                                copied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600'
                              }`}
                            >
                              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                              {copied ? 'Đã sao chép' : 'Chọn mua'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {/* Dòng ghi chú cuối bảng tự động đồng bộ từ Google Sheet */}
      {notice && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/70 p-4 text-center sm:flex-row sm:px-6 sm:text-left dark:border-blue-500/20 dark:bg-blue-950/30">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{notice}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Liên hệ trực tiếp {SITE_CONFIG.ownerName} – {SITE_CONFIG.name} để được tư vấn &amp; báo giá tốt nhất.
              </p>
            </div>
          </div>
          <a
            href={SITE_CONFIG.contacts.zaloUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <MessageCircle className="h-4 w-4" /> Inbox báo giá
          </a>
        </div>
      )}
    </div>
  );
}
