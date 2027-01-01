import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  ListOrdered,
  Pencil,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Tag,
  Wrench,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  SpringSelect,
  type SpringSelectOption,
} from '../../../components/ui/SpringSelect';
import { useTheme } from '../../../hooks/useTheme';
import type { RemoteFeatureStatus } from '../../../lib/remoteConfig';
import { TOOL_CATEGORIES, TOOLS } from '../../../registry/tools';
import {
  FEATURE_BADGE_PRESETS,
  FEATURE_STATUS_OPTIONS,
  buildMergedFeatureRows,
  computePendingFeatureUpdates,
  getEffectiveFeatureDraft,
  isFeatureRowDirty,
  moveFeatureOrder,
  normalizeOrderValue,
  renumberFeatureOrders,
  sortFeatureRowsByEffectiveOrder,
  type FeatureDraft,
  type FeatureMergedRow,
} from './lib/featuresAdminLogic';
import type { FeatureSheetItem, FeatureUpdatePayload } from './types';

interface Props {
  sheetItems: FeatureSheetItem[];
  drafts: Record<string, FeatureDraft>;
  onDraftsChange: React.Dispatch<React.SetStateAction<Record<string, FeatureDraft>>>;
  syncedAt: number | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  readOnly?: boolean;
  onRefresh: () => void;
  onSave: (updates: FeatureUpdatePayload[]) => Promise<void>;
}

const DIRTY_CLS =
  'border-amber-400 bg-amber-50/80 ring-1 ring-amber-300/60 dark:border-amber-400/70 dark:bg-amber-500/15 dark:ring-amber-400/30';

const TOOL_ICON_BY_SLUG = new Map(TOOLS.map((t) => [t.slug, t.icon]));

const STATUS_META_MAP = new Map(FEATURE_STATUS_OPTIONS.map((opt) => [opt.value, opt]));

const STATUS_SELECT_OPTIONS: readonly SpringSelectOption<RemoteFeatureStatus>[] = [
  {
    value: 'active',
    label: 'Hiển thị (Đang bật)',
    triggerLabel: 'Hiển thị (Đang bật)',
    desc: 'Hiện công khai trên Trang chủ & Navbar',
    icon: CheckCircle2,
    iconBoxClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    activeRowClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  {
    value: 'hidden',
    label: 'Đang ẩn',
    triggerLabel: 'Đang ẩn',
    desc: 'Ẩn hoàn toàn khỏi khách truy cập',
    icon: EyeOff,
    iconBoxClass: 'bg-slate-500/15 text-slate-500 dark:text-zinc-400',
    activeRowClass: 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-zinc-200',
  },
  {
    value: 'maintenance',
    label: 'Bảo trì',
    triggerLabel: 'Bảo trì',
    desc: 'Mở trang sẽ hiện màn hình thông báo bảo trì',
    icon: Wrench,
    iconBoxClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
    activeRowClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  {
    value: 'coming_soon',
    label: 'Sắp ra mắt',
    triggerLabel: 'Sắp ra mắt',
    desc: 'Gắn trạng thái sắp phát hành',
    icon: Clock,
    iconBoxClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    activeRowClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
];

function buildBadgeSelectOptions(defaultBadge?: string): SpringSelectOption<string>[] {
  return [
    {
      value: '',
      label: 'Mặc định theo code',
      triggerLabel: `Mặc định (${defaultBadge ?? 'Không có'})`,
      desc: defaultBadge ? `Hiển thị nhãn "${defaultBadge}"` : 'Không hiển thị nhãn',
      icon: Tag,
      iconBoxClass: 'bg-slate-500/12 text-slate-500 dark:text-zinc-400',
    },
    {
      value: 'Nổi bật',
      label: 'Nổi bật',
      desc: 'Nhấn mạnh công cụ chủ lực',
      icon: Sparkles,
      iconBoxClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
      pill: {
        text: 'Nổi bật',
        className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
      },
      activeRowClass: 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
    },
    {
      value: 'Phổ biến',
      label: 'Phổ biến',
      desc: 'Công cụ được dùng nhiều',
      icon: Sparkles,
      iconBoxClass: 'bg-blue-500/15 text-blue-600 dark:text-sky-300',
      pill: {
        text: 'Phổ biến',
        className: 'bg-blue-100 text-blue-700 dark:bg-sky-500/20 dark:text-sky-200',
      },
      activeRowClass: 'bg-blue-500/12 text-blue-700 dark:text-sky-300',
    },
    {
      value: 'Mới',
      label: 'Mới',
      desc: 'Tính năng vừa ra mắt',
      icon: Sparkles,
      iconBoxClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
      pill: {
        text: 'Mới',
        className: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
      },
      activeRowClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
    },
    {
      value: 'none',
      label: 'Ẩn nhãn',
      triggerLabel: 'Ẩn nhãn (none)',
      desc: 'Ghi "none" để tắt cả nhãn mặc định',
      icon: EyeOff,
      iconBoxClass: 'bg-slate-500/15 text-slate-500 dark:text-zinc-400',
      pill: {
        text: 'none',
        className: 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-zinc-300',
      },
    },
    {
      value: '__custom__',
      label: 'Tùy chỉnh...',
      desc: 'Tự nhập chữ nhãn ngắn (VD: Hot, Beta)',
      icon: Pencil,
      iconBoxClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    },
  ];
}

type StatusFilter = 'all' | RemoteFeatureStatus;

function getBadgeSelectValue(badge: string): string {
  const trimmed = badge.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'none' || trimmed === '-') return 'none';
  if ((FEATURE_BADGE_PRESETS as readonly string[]).includes(trimmed)) return trimmed;
  return '__custom__';
}

export function FeaturesEditorPanel({
  sheetItems,
  drafts,
  onDraftsChange,
  syncedAt,
  loading,
  saving,
  error,
  readOnly = false,
  onRefresh,
  onSave,
}: Props) {
  const { theme } = useTheme();
  const isCyber = theme === 'cyber';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [customBadgeSlugs, setCustomBadgeSlugs] = useState<Record<string, boolean>>({});
  const [focusedOrderSlug, setFocusedOrderSlug] = useState<string | null>(null);
  const frozenOrderRef = useRef<string[]>([]);

  const mergedRows = useMemo(
    () => buildMergedFeatureRows(sheetItems, TOOLS),
    [sheetItems],
  );

  const liveOrderedRows = useMemo(
    () => sortFeatureRowsByEffectiveOrder(mergedRows, drafts),
    [mergedRows, drafts],
  );

  // Giữ nguyên thứ tự hiển thị trong lúc admin đang gõ số vào ô Thứ tự để tránh card nhảy khỏi con trỏ
  const orderedRows = useMemo(() => {
    if (!focusedOrderSlug || frozenOrderRef.current.length === 0) {
      return liveOrderedRows;
    }
    const bySlug = new Map(mergedRows.map((r) => [r.slug, r]));
    const out: FeatureMergedRow[] = [];
    const seen = new Set<string>();
    for (const slug of frozenOrderRef.current) {
      const row = bySlug.get(slug);
      if (row) {
        out.push(row);
        seen.add(slug);
      }
    }
    for (const row of liveOrderedRows) {
      if (!seen.has(row.slug)) out.push(row);
    }
    return out;
  }, [focusedOrderSlug, liveOrderedRows, mergedRows]);

  const pendingUpdates = useMemo(
    () => computePendingFeatureUpdates(mergedRows, drafts),
    [mergedRows, drafts],
  );

  const counts = useMemo(() => {
    const res: Record<StatusFilter, number> = {
      all: orderedRows.length,
      active: 0,
      hidden: 0,
      maintenance: 0,
      coming_soon: 0,
    };
    for (const row of orderedRows) {
      const eff = getEffectiveFeatureDraft(row, drafts);
      res[eff.status] = (res[eff.status] || 0) + 1;
    }
    return res;
  }, [orderedRows, drafts]);

  const isFiltered = statusFilter !== 'all' || search.trim().length > 0;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedRows.filter((row) => {
      const eff = getEffectiveFeatureDraft(row, drafts);
      if (statusFilter !== 'all' && eff.status !== statusFilter) return false;
      if (!q) return true;
      const catLabel = row.category ? TOOL_CATEGORIES[row.category].label.toLowerCase() : '';
      return (
        row.title.toLowerCase().includes(q) ||
        row.shortTitle.toLowerCase().includes(q) ||
        row.slug.toLowerCase().includes(q) ||
        catLabel.includes(q) ||
        eff.badge.toLowerCase().includes(q) ||
        eff.notice.toLowerCase().includes(q)
      );
    });
  }, [orderedRows, drafts, statusFilter, search]);

  const updateRowDraft = (base: FeatureMergedRow, patch: Partial<FeatureDraft>) => {
    if (readOnly) return;
    onDraftsChange((prev) => {
      const current = getEffectiveFeatureDraft(base, prev);
      const next: FeatureDraft = { ...current, ...patch };
      if (!isFeatureRowDirty(base, next)) {
        const clone = { ...prev };
        delete clone[base.slug];
        return clone;
      }
      return { ...prev, [base.slug]: next };
    });
  };

  const resetRowDraft = (slug: string) => {
    onDraftsChange((prev) => {
      if (!(slug in prev)) return prev;
      const clone = { ...prev };
      delete clone[slug];
      return clone;
    });
    setCustomBadgeSlugs((prev) => {
      if (!(slug in prev)) return prev;
      const clone = { ...prev };
      delete clone[slug];
      return clone;
    });
  };

  const handleMove = (slug: string, direction: 'up' | 'down') => {
    if (readOnly || isFiltered) return;
    setFocusedOrderSlug(null);
    onDraftsChange((prev) => moveFeatureOrder(mergedRows, prev, slug, direction));
  };

  const handleRenumber = () => {
    if (readOnly) return;
    setFocusedOrderSlug(null);
    onDraftsChange((prev) => renumberFeatureOrders(mergedRows, prev));
  };

  const baseInputCls = isCyber
    ? 'border-white/10 bg-white/[0.04] text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none'
    : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400';

  return (
    <div className={`space-y-4 ${!readOnly && pendingUpdates.length > 0 ? 'pb-24' : ''}`}>
      {/* Thanh tiêu đề & thao tác */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Quản lý Công cụ &amp; Tiện ích (Tab Features)
            </h2>
            {readOnly && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-200">
                <Eye className="h-3 w-3" />
                Chế độ chỉ xem
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {readOnly
              ? 'Bạn đang xem danh sách bật/tắt công cụ ở chế độ chỉ đọc.'
              : 'Bật/tắt hiển thị, đổi nhãn (Badge), sắp xếp thứ tự và thêm thông báo bảo trì đồng bộ trực tiếp với Trang chủ & Navbar.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {syncedAt && (
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Đồng bộ lúc {new Date(syncedAt).toLocaleTimeString('vi-VN')}
            </span>
          )}
          {!readOnly && (
            <button
              type="button"
              disabled={loading || saving || orderedRows.length === 0}
              onClick={handleRenumber}
              title="Đánh số thứ tự liên tiếp 1 → N theo danh sách hiện tại (xử lý các số trùng nhau)"
              className="ktit-admin-accent-btn inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>Đánh số 1→{orderedRows.length}</span>
            </button>
          )}
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => {
              if (
                pendingUpdates.length > 0 &&
                !window.confirm(
                  `Bạn đang có ${pendingUpdates.length} công cụ chưa lưu. Tiếp tục tải lại dữ liệu mới nhất từ tab Features?`,
                )
              ) {
                return;
              }
              onRefresh();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại Features
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>{error}</p>
            {/Action không hợp lệ/i.test(error) && (
              <p className="font-normal opacity-90">
                Gợi ý: Hãy dán bản <code>apps-script/Code.gs</code> mới nhất vào Apps Script của{' '}
                <strong>KTIT Store App</strong> rồi chọn{' '}
                <strong>Deploy → Manage deployments → New version</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Thanh lọc trạng thái + tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all' as const, label: 'Tất cả' },
              ...FEATURE_STATUS_OPTIONS.map((o) => ({ id: o.value, label: o.shortLabel })),
            ]
          ).map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition ${
                  active
                    ? 'ktit-admin-kpi-active border-blue-500/60 bg-blue-50 text-blue-700 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-cyan-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-white/20'
                }`}
              >
                <span>{chip.label}</span>
                <span className="num rounded-md bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-extrabold dark:bg-white/10">
                  {counts[chip.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên công cụ, slug..."
            className={`h-9 w-full rounded-xl border pl-8 pr-8 text-xs font-semibold transition ${baseInputCls}`}
          />
          {search && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Danh sách công cụ */}
      {loading && sheetItems.length === 0 ? (
        <div className="grid min-h-[200px] place-items-center rounded-2xl border border-dashed border-slate-200 text-xs font-semibold text-slate-400 dark:border-white/10">
          Đang tải danh sách công cụ từ tab Features...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="grid min-h-[140px] place-items-center rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs font-semibold text-slate-400 dark:border-white/10">
          Không tìm thấy công cụ nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredRows.map((row, visibleIdx) => {
            const eff = getEffectiveFeatureDraft(row, drafts);
            const dirty = isFeatureRowDirty(row, drafts[row.slug]);
            const ToolIcon = TOOL_ICON_BY_SLUG.get(row.slug) ?? Puzzle;
            const statusMeta = STATUS_META_MAP.get(eff.status);
            const badgeSelectVal = customBadgeSlugs[row.slug]
              ? '__custom__'
              : getBadgeSelectValue(eff.badge);
            const isCustomBadge = badgeSelectVal === '__custom__';
            const isVisibleOnWeb = eff.status === 'active';
            const canMoveUp = !readOnly && !isFiltered && visibleIdx > 0;
            const canMoveDown =
              !readOnly && !isFiltered && visibleIdx < filteredRows.length - 1;

            return (
              <article
                key={row.slug}
                className={`rounded-2xl border p-3.5 transition sm:p-4 ${
                  dirty
                    ? DIRTY_CLS
                    : isCyber
                      ? 'cyber-pricing-card border-white/10'
                      : 'border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900/80'
                }`}
              >
                {/* Hàng 1: Thứ tự + Thông tin công cụ + Bật/Ẩn & Trạng thái */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
                    {/* Nút lên / xuống + ô số thứ tự */}
                    <div className="flex shrink-0 items-center gap-1">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          title={
                            isFiltered
                              ? 'Bỏ bộ lọc để sắp xếp thứ tự'
                              : 'Đưa công cụ lên trên'
                          }
                          aria-label={`Đưa ${row.shortTitle} lên trên`}
                          onClick={() => handleMove(row.slug, 'up')}
                          className="grid h-5 w-6 place-items-center rounded-md border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400 dark:hover:text-white"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          title={
                            isFiltered
                              ? 'Bỏ bộ lọc để sắp xếp thứ tự'
                              : 'Đưa công cụ xuống dưới'
                          }
                          aria-label={`Đưa ${row.shortTitle} xuống dưới`}
                          onClick={() => handleMove(row.slug, 'down')}
                          className="grid h-5 w-6 place-items-center rounded-md border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400 dark:hover:text-white"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>

                      <input
                        type="number"
                        min={0}
                        max={9999}
                        inputMode="numeric"
                        aria-label={`Thứ tự hiển thị của ${row.shortTitle}`}
                        title="Thứ tự hiển thị (nhỏ hơn đứng trước)"
                        disabled={readOnly}
                        value={eff.order === null ? '' : eff.order}
                        onFocus={() => {
                          frozenOrderRef.current = liveOrderedRows.map((r) => r.slug);
                          setFocusedOrderSlug(row.slug);
                        }}
                        onBlur={() => {
                          setFocusedOrderSlug((cur) => (cur === row.slug ? null : cur));
                        }}
                        onChange={(e) => {
                          const parsed = normalizeOrderValue(e.target.value);
                          updateRowDraft(row, { order: parsed });
                        }}
                        placeholder="#"
                        className={`num h-10 w-12 rounded-xl border px-1.5 text-center text-xs font-extrabold transition disabled:cursor-default disabled:opacity-75 ${baseInputCls}`}
                      />
                    </div>

                    {/* Icon thương hiệu / công cụ */}
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-black/5 shadow-sm dark:border-white/10"
                      style={{
                        backgroundColor: `${row.accent}1a`,
                        color: row.accent,
                      }}
                    >
                      <ToolIcon className="h-5 w-5" />
                    </span>

                    {/* Tên + slug + danh mục */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-xs font-extrabold text-slate-900 dark:text-white sm:text-sm">
                          {row.title}
                        </h3>
                        {row.existsInCode && (
                          <a
                            href={`/${row.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            title={`Mở trang /${row.slug} trong tab mới`}
                            className="ktit-admin-accent-link inline-flex items-center rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-500 dark:hover:bg-white/10 dark:hover:text-cyan-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-zinc-300">
                          /{row.slug}
                        </code>
                        {row.category && (
                          <span className="rounded bg-slate-100/80 px-1.5 py-0.5 font-semibold text-slate-500 dark:bg-white/[0.05] dark:text-zinc-400">
                            {TOOL_CATEGORIES[row.category].label}
                          </span>
                        )}
                        {row.row !== null ? (
                          <span className="text-slate-400 dark:text-zinc-500">
                            hàng {row.row}
                          </span>
                        ) : (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                            Chưa có trên Sheet (sẽ thêm khi lưu)
                          </span>
                        )}
                        {!row.existsInCode && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-bold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                            Chỉ có trên Sheet
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Nhóm điều khiển trạng thái bên phải */}
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    {/* Công tắc bật/ẩn nhanh */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                        {isVisibleOnWeb ? 'Đang bật' : 'Đang ẩn'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isVisibleOnWeb}
                        aria-label={`Bật hoặc ẩn công cụ ${row.shortTitle}`}
                        disabled={readOnly}
                        onClick={() =>
                          updateRowDraft(row, {
                            status: isVisibleOnWeb ? 'hidden' : 'active',
                          })
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          isVisibleOnWeb
                            ? 'bg-emerald-500 dark:bg-cyan-500'
                            : 'bg-slate-300 dark:bg-white/15'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            isVisibleOnWeb ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Dropdown 4 trạng thái (SpringSelect chuẩn 7 theme) */}
                    <SpringSelect<RemoteFeatureStatus>
                      ariaLabel={`Trạng thái chi tiết của ${row.shortTitle}`}
                      disabled={readOnly}
                      theme={theme}
                      align="right"
                      minMenuWidth={256}
                      value={eff.status}
                      options={STATUS_SELECT_OPTIONS}
                      onChange={(nextStatus) => updateRowDraft(row, { status: nextStatus })}
                      className="min-w-[168px]"
                      triggerClassName={statusMeta?.badgeClass}
                    />

                    {dirty && !readOnly && (
                      <button
                        type="button"
                        title="Hoàn tác thay đổi của công cụ này"
                        aria-label={`Hoàn tác ${row.shortTitle}`}
                        onClick={() => resetRowDraft(row.slug)}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-300 bg-white/80 text-amber-700 transition hover:bg-amber-100 dark:border-amber-400/40 dark:bg-white/10 dark:text-amber-300"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Hàng 2: Nhãn (Badge) + Ghi chú / Thông báo bảo trì */}
                <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 dark:border-white/[0.07] sm:grid-cols-12">
                  <div className="flex flex-col gap-1 sm:col-span-5 lg:col-span-4">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                      Nhãn hiển thị (Badge)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <SpringSelect
                        ariaLabel={`Chọn nhãn hiển thị cho ${row.shortTitle}`}
                        disabled={readOnly}
                        theme={theme}
                        minMenuWidth={236}
                        value={badgeSelectVal}
                        options={buildBadgeSelectOptions(row.defaultBadge)}
                        className="min-w-0 flex-1"
                        onChange={(val) => {
                          if (val === '__custom__') {
                            setCustomBadgeSlugs((prev) => ({ ...prev, [row.slug]: true }));
                            if (
                              !eff.badge ||
                              eff.badge.toLowerCase() === 'none' ||
                              (FEATURE_BADGE_PRESETS as readonly string[]).includes(eff.badge)
                            ) {
                              updateRowDraft(row, { badge: 'Hot' });
                            }
                          } else {
                            setCustomBadgeSlugs((prev) => {
                              if (!(row.slug in prev)) return prev;
                              const clone = { ...prev };
                              delete clone[row.slug];
                              return clone;
                            });
                            updateRowDraft(row, { badge: val });
                          }
                        }}
                      />

                      {isCustomBadge && (
                        <input
                          type="text"
                          maxLength={40}
                          disabled={readOnly}
                          value={eff.badge}
                          onChange={(e) => updateRowDraft(row, { badge: e.target.value })}
                          placeholder="VD: Hot, Beta..."
                          className={`h-9 w-28 shrink-0 rounded-xl border px-2.5 text-xs font-semibold transition disabled:cursor-default disabled:opacity-75 ${baseInputCls}`}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 sm:col-span-7 lg:col-span-8">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                      Thông báo / Ghi chú (hiện khi Bảo trì hoặc Sắp ra mắt)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      disabled={readOnly}
                      value={eff.notice}
                      onChange={(e) => updateRowDraft(row, { notice: e.target.value })}
                      placeholder="Để trống nếu không cần thông báo..."
                      className={`h-9 w-full rounded-xl border px-3 text-xs font-medium transition disabled:cursor-default disabled:opacity-75 ${baseInputCls}`}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Thanh Lưu hàng loạt ghim dưới đáy */}
      {!readOnly && pendingUpdates.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <div
            className={`pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 shadow-2xl backdrop-blur-xl ${
              isCyber
                ? 'border-amber-400/45 bg-zinc-950/92 text-white shadow-[0_12px_36px_-10px_rgba(245,158,11,0.45)]'
                : 'border-amber-300 bg-white/95 text-slate-900 shadow-2xl dark:border-amber-500/40 dark:bg-zinc-900/95 dark:text-white'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" />
              <span>
                Đang có{' '}
                <strong className="num text-amber-600 dark:text-amber-400">
                  {pendingUpdates.length}
                </strong>{' '}
                công cụ chưa lưu
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  onDraftsChange({});
                  setCustomBadgeSlugs({});
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void onSave(pendingUpdates)}
                className={
                  isCyber
                    ? 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 text-xs font-extrabold text-white shadow-[0_0_18px_rgba(6,182,212,0.4)] hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50'
                    : 'ktit-admin-primary-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50'
                }
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : `Lưu ${pendingUpdates.length} công cụ`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
