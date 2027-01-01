import {
  AlertCircle,
  ExternalLink,
  Eye,
  History,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clearSheetProductsCache, refreshSheetPricing } from '../../../hooks/useSheetProducts';
import { useTheme } from '../../../hooks/useTheme';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  AddProductDialog,
  hasAddProductDraftContent,
  type AddProductDraft,
} from './components/AddProductDialog';
import {
  AddVariantDialog,
  type AddVariantDraft,
} from './components/AddVariantDialog';
import { ConflictDialog } from './components/ConflictDialog';
import { PriceLogModal } from './components/PriceLogModal';
import { ProductEditCard } from './components/ProductEditCard';
import {
  adminPriceAddProduct,
  adminPriceAddVariant,
  adminPriceBatchUpdate,
  adminPriceDeleteVariant,
  adminPriceList,
} from './lib/pricingAdminApi';
import {
  computeDraftUpdates,
  groupPricingSheetRows,
  parseEditablePrice,
} from './lib/pricingAdminLogic';
import type {
  NewProductVariantInput,
  PricingBatchUpdateItem,
  PricingConflictItem,
  PricingLogEntry,
  PricingProductGroup,
  PricingRowPatch,
  PricingSheetRow,
} from './types';

type FilterMode = 'all' | 'visible' | 'hidden' | 'featured' | 'missing_price';

interface Props {
  apiUrl: string;
  token: string;
  isActive?: boolean;
  readOnly?: boolean;
  refreshSeq?: number;
  onLoadingChange?: (loading: boolean) => void;
  onApiError: (err: unknown) => void;
  onToast: (msg: string) => void;
}

export function PricingEditorSection({
  apiUrl,
  token,
  isActive = true,
  readOnly = false,
  refreshSeq = 0,
  onLoadingChange,
  onApiError,
  onToast,
}: Props) {
  const { theme } = useTheme();
  const isCyber = theme === 'cyber';

  const [rows, setRows] = useState<PricingSheetRow[]>([]);
  const [logs, setLogs] = useState<PricingLogEntry[]>([]);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Record<number, PricingRowPatch>>({});
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addProductDraft, setAddProductDraft] = useState<AddProductDraft | null>(null);
  const [addTarget, setAddTarget] = useState<PricingProductGroup | null>(null);
  const [addVariantDrafts, setAddVariantDrafts] = useState<Record<string, AddVariantDraft>>({});
  const [deleteTarget, setDeleteTarget] = useState<PricingSheetRow | null>(null);
  const [conflictState, setConflictState] = useState<{
    conflicts: PricingConflictItem[];
    freshRows: PricingSheetRow[];
    pendingUpdates: PricingBatchUpdateItem[] | null;
  } | null>(null);

  const deleteBackdrop = useBackdropClose(() => setDeleteTarget(null), saving);
  const hasSavedProductDraft = hasAddProductDraftContent(addProductDraft);

  const clearVariantDraft = useCallback((groupKey: string) => {
    setAddVariantDrafts((prev) => {
      if (!(groupKey in prev)) return prev;
      const next = { ...prev };
      delete next[groupKey];
      return next;
    });
  }, []);

  const dirtyCountRef = useRef(0);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const hasLoadedRef = useRef(false);
  const lastRefreshSeqRef = useRef(refreshSeq);
  const fetchReqIdRef = useRef(0);

  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  const fetchPricing = useCallback(
    async (silent = false) => {
      if (!apiUrl) return;
      const reqId = ++fetchReqIdRef.current;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await adminPriceList(apiUrl, tokenRef.current);
        if (reqId !== fetchReqIdRef.current) return;
        setRows(res.rows);
        setLogs(res.logs);
        setSyncedAt(res.syncedAt);
      } catch (err) {
        if (reqId !== fetchReqIdRef.current) return;
        if (!silent) {
          const msg = err instanceof Error ? err.message : 'Không tải được bảng giá từ Sheet.';
          setError(msg);
          onApiError(err);
        }
      } finally {
        if (!silent && reqId === fetchReqIdRef.current) setLoading(false);
      }
    },
    [apiUrl, onApiError],
  );

  // Chỉ tải 1 lần duy nhất khi mở tab Bảng giá lần đầu trong phiên
  useEffect(() => {
    if (hasLoadedRef.current || !apiUrl) return;
    hasLoadedRef.current = true;
    void fetchPricing(false);
  }, [apiUrl, fetchPricing]);

  // Tải lại thủ công khi bấm nút Làm mới trên Header của Admin
  useEffect(() => {
    if (refreshSeq === lastRefreshSeqRef.current) return;
    lastRefreshSeqRef.current = refreshSeq;
    if (
      dirtyCountRef.current > 0 &&
      !window.confirm(
        `Bạn đang có ${dirtyCountRef.current} ô chưa lưu. Tải lại từ Sheet sẽ giữ nguyên các ô chưa lưu trừ khi bạn bấm Hủy. Tiếp tục tải lại?`,
      )
    ) {
      return;
    }
    void fetchPricing(false);
  }, [refreshSeq, fetchPricing]);

  const { updates, dirtyRowCount, dirtyFieldCount } = useMemo(
    () => computeDraftUpdates(rows, drafts),
    [rows, drafts],
  );

  useEffect(() => {
    dirtyCountRef.current = dirtyFieldCount;
  }, [dirtyFieldCount]);

  // Cảnh báo trình duyệt nếu đóng tab khi còn ô chưa lưu
  useEffect(() => {
    if (dirtyFieldCount === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyFieldCount]);

  const groups = useMemo(() => groupPricingSheetRows(rows), [rows]);

  const stats = useMemo(() => {
    let visibleProducts = 0;
    let hiddenProducts = 0;
    let featuredRows = 0;
    let missingPriceRows = 0;
    for (const g of groups) {
      const firstDraft = drafts[g.variants[0].stt];
      const vis = firstDraft?.visible !== undefined ? firstDraft.visible : g.visible;
      if (vis) visibleProducts++;
      else hiddenProducts++;
    }
    for (const r of rows) {
      const d = drafts[r.stt];
      const pt = d?.priceText !== undefined ? d.priceText : r.priceText;
      if (parseEditablePrice(pt).kind === 'empty') missingPriceRows++;
      const feat = d?.featured !== undefined ? d.featured : r.featured;
      if (feat) featuredRows++;
    }
    return {
      totalProducts: groups.length,
      visibleProducts,
      hiddenProducts,
      featuredRows,
      totalRows: rows.length,
      missingPriceRows,
    };
  }, [groups, rows, drafts]);

  const filteredGroups = useMemo(() => {
    const q = removeVietnameseTones(query.trim()).toLowerCase();
    const qCompact = q.replace(/[^a-z0-9]/g, '');

    return groups.filter((g) => {
      const firstDraft = drafts[g.variants[0].stt];
      const vis = firstDraft?.visible !== undefined ? firstDraft.visible : g.visible;

      if (filterMode === 'visible' && !vis) return false;
      if (filterMode === 'hidden' && vis) return false;
      if (filterMode === 'featured') {
        const hasFeatured = g.variants.some((v) => {
          const d = drafts[v.stt];
          return d?.featured !== undefined ? d.featured : v.featured;
        });
        if (!hasFeatured) return false;
      }
      if (filterMode === 'missing_price') {
        const hasMissing = g.variants.some((v) => {
          const d = drafts[v.stt];
          const pt = d?.priceText !== undefined ? d.priceText : v.priceText;
          return parseEditablePrice(pt).kind === 'empty';
        });
        if (!hasMissing) return false;
      }

      if (!q) return true;
      const hayRaw = [
        g.name,
        g.type,
        g.note,
        ...g.variants.map((v) => `${v.stt} ${v.duration} ${v.priceText} ${v.warranty}`),
      ].join(' ');
      const hayNorm = removeVietnameseTones(hayRaw).toLowerCase();
      if (hayNorm.includes(q)) return true;
      return qCompact.length > 0 && hayNorm.replace(/[^a-z0-9]/g, '').includes(qCompact);
    });
  }, [groups, drafts, filterMode, query]);

  const handlePatchRow = useCallback((stt: number, patch: Partial<PricingRowPatch>) => {
    setDrafts((prev) => ({
      ...prev,
      [stt]: { ...prev[stt], ...patch },
    }));
  }, []);

  const handlePatchGroup = useCallback(
    (group: PricingProductGroup, patch: Partial<PricingRowPatch>) => {
      setDrafts((prev) => {
        const next = { ...prev };
        // Tên & Ẩn/Hiện áp dụng cho tất cả kỳ hạn trong cụm sản phẩm
        if (patch.name !== undefined || patch.visible !== undefined) {
          for (const v of group.variants) {
            next[v.stt] = {
              ...next[v.stt],
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
            };
          }
        }
        // Loại (cột C) nếu gộp chung nhiều sản phẩm -> cập nhật đồng bộ tất cả dòng trong vùng gộp đó
        if (patch.type !== undefined) {
          const [t1, t2] = group.typeSpan;
          for (const r of rows) {
            if (r.row >= t1 && r.row <= t2) {
              next[r.stt] = { ...next[r.stt], type: patch.type };
            }
          }
        }
        // Ghi chú (cột G) nếu gộp chung nhiều sản phẩm -> cập nhật đồng bộ tất cả dòng trong vùng gộp đó
        if (patch.note !== undefined) {
          const [n1, n2] = group.noteSpan;
          for (const r of rows) {
            if (r.row >= n1 && r.row <= n2) {
              next[r.stt] = { ...next[r.stt], note: patch.note };
            }
          }
        }
        return next;
      });
    },
    [rows],
  );

  const syncPublicPricingCache = () => {
    clearSheetProductsCache();
    void refreshSheetPricing();
  };

  const handleSaveBatch = async (force = false) => {
    const batchToSend =
      force && conflictState?.pendingUpdates ? conflictState.pendingUpdates : updates;
    if (batchToSend.length === 0) return;

    setSaving(true);
    setError(null);
    try {
      const res = await adminPriceBatchUpdate(apiUrl, token, batchToSend, force);
      if (res.status === 'conflict') {
        setConflictState({
          conflicts: res.conflicts,
          freshRows: res.rows,
          pendingUpdates: batchToSend,
        });
        return;
      }
      setRows(res.rows);
      setLogs(res.logs);
      setSyncedAt(res.syncedAt);
      setDrafts({});
      setConflictState(null);
      syncPublicPricingCache();
      onToast(`Đã lưu ${res.updatedCount ?? batchToSend.length} thay đổi lên Google Sheet`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi khi lưu bảng giá.';
      setError(msg);
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAcceptSheetConflict = () => {
    if (!conflictState) return;
    const conflictStts = new Set(conflictState.conflicts.map((c) => c.stt));
    setRows(conflictState.freshRows);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const stt of conflictStts) {
        delete next[stt];
      }
      return next;
    });
    setConflictState(null);
    onToast('Đã cập nhật theo bản mới nhất trên Google Sheet');
  };

  const handleAddVariant = async (payload: {
    duration: string;
    priceText: string;
    warranty: string;
    showSavings: boolean;
  }) => {
    if (!addTarget) return;
    const anchor = addTarget.variants[addTarget.variants.length - 1];
    setSaving(true);
    setError(null);
    try {
      const res = await adminPriceAddVariant(apiUrl, token, {
        stt: anchor.stt,
        row: anchor.row,
        expectedHash: anchor.rowHash,
        ...payload,
      });
      if (res.status === 'conflict') {
        setAddTarget(null);
        setConflictState({
          conflicts: res.conflicts,
          freshRows: res.rows,
          pendingUpdates: null,
        });
        return;
      }
      setRows(res.rows);
      setLogs(res.logs);
      setSyncedAt(res.syncedAt);
      setDrafts({});
      clearVariantDraft(addTarget.id);
      setAddTarget(null);
      syncPublicPricingCache();
      onToast(`Đã thêm kỳ hạn "${payload.duration}" cho ${addTarget.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thêm được kỳ hạn.';
      setError(msg);
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddProduct = async (payload: {
    name: string;
    type: string;
    note: string;
    visible: boolean;
    variants: NewProductVariantInput[];
  }) => {
    setSaving(true);
    setError(null);
    try {
      const res = await adminPriceAddProduct(apiUrl, token, payload);
      setRows(res.rows);
      setLogs(res.logs);
      setSyncedAt(res.syncedAt);
      setDrafts({});
      setAddProductDraft(null);
      setAddProductOpen(false);
      syncPublicPricingCache();
      onToast(`Đã thêm sản phẩm "${payload.name}" (${payload.variants.length} kỳ hạn)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thêm được sản phẩm mới.';
      setError(msg);
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteVariant = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError(null);
    try {
      const res = await adminPriceDeleteVariant(apiUrl, token, {
        stt: deleteTarget.stt,
        row: deleteTarget.row,
        expectedHash: deleteTarget.rowHash,
      });
      if (res.status === 'conflict') {
        setDeleteTarget(null);
        setConflictState({
          conflicts: res.conflicts,
          freshRows: res.rows,
          pendingUpdates: null,
        });
        return;
      }
      setRows(res.rows);
      setLogs(res.logs);
      setSyncedAt(res.syncedAt);
      setDrafts({});
      const deletedLabel = `${deleteTarget.name} (${deleteTarget.duration})`;
      setDeleteTarget(null);
      syncPublicPricingCache();
      onToast(`Đã xóa kỳ hạn ${deletedLabel}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không xóa được kỳ hạn.';
      setError(msg);
      onApiError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`space-y-4 ${dirtyFieldCount > 0 ? 'pb-24' : ''}`}>
      {/* Thẻ thống kê nhanh */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={`rounded-2xl border p-3.5 text-left transition ${
            filterMode === 'all'
              ? 'ktit-admin-kpi-active border-blue-400 bg-blue-50/70 dark:border-cyan-400/50 dark:bg-cyan-500/10'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
            Tổng sản phẩm
          </p>
          <p className="num mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
            {stats.totalProducts}
            <span className="ml-1.5 text-xs font-semibold text-slate-400 dark:text-zinc-400">
              ({stats.totalRows} dòng)
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('visible')}
          className={`rounded-2xl border p-3.5 text-left transition ${
            filterMode === 'visible'
              ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-400/50 dark:bg-emerald-500/10'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Đang hiện</p>
          <p className="num mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {stats.visibleProducts}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('hidden')}
          className={`rounded-2xl border p-3.5 text-left transition ${
            filterMode === 'hidden'
              ? 'border-slate-400 bg-slate-100 dark:border-white/30 dark:bg-white/[0.08]'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">Đang ẩn</p>
          <p className="num mt-1 text-xl font-extrabold text-slate-600 dark:text-zinc-300">
            {stats.hiddenProducts}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('featured')}
          className={`rounded-2xl border p-3.5 text-left transition ${
            filterMode === 'featured'
              ? 'border-amber-400 bg-amber-50/70 dark:border-amber-400/50 dark:bg-amber-500/10'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
            Gói tiêu biểu (Ctrl K)
          </p>
          <p className="num mt-1 text-xl font-extrabold text-amber-600 dark:text-amber-400">
            {stats.featuredRows}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('missing_price')}
          className={`rounded-2xl border p-3.5 text-left transition ${
            filterMode === 'missing_price'
              ? 'border-rose-400 bg-rose-50/70 dark:border-rose-400/50 dark:bg-rose-500/10'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03]'
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
            Chưa nhập giá
          </p>
          <p
            className={`num mt-1 text-xl font-extrabold ${
              stats.missingPriceRows > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-400 dark:text-zinc-500'
            }`}
          >
            {stats.missingPriceRows}
          </p>
        </button>
      </div>

      {/* Thanh công cụ tìm kiếm + lọc + Lịch sử + Tải lại + Mở /bang-gia */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm sản phẩm, loại, ghi chú hoặc #STT..."
            className={
              isCyber
                ? 'h-10 w-full rounded-xl border border-white/10 bg-zinc-900/80 pl-10 pr-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none'
                : 'h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-xs text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white'
            }
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {syncedAt && (
            <span className="hidden text-[11px] font-medium text-slate-400 xl:inline">
              Đồng bộ lúc {new Date(syncedAt).toLocaleTimeString('vi-VN')}
            </span>
          )}

          {readOnly && (
            <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3 text-xs font-bold text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200">
              <Eye className="h-3.5 w-3.5" />
              <span>Chế độ chỉ xem</span>
            </span>
          )}

          {!readOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setAddProductOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            >
              <PackagePlus className="h-3.5 w-3.5" />
              <span>Thêm sản phẩm</span>
              {hasSavedProductDraft && (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                  nháp
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <History className="h-3.5 w-3.5" />
            <span>Lịch sử ({logs.length})</span>
          </button>

          <button
            type="button"
            disabled={loading || saving}
            onClick={() => {
              if (
                dirtyFieldCount > 0 &&
                !window.confirm(
                  `Bạn đang có ${dirtyFieldCount} ô chưa lưu. Tải lại từ Sheet sẽ giữ nguyên các ô chưa lưu trừ khi bạn bấm Hủy. Tiếp tục tải lại?`,
                )
              ) {
                return;
              }
              void fetchPricing(false);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Tải lại từ Sheet</span>
          </button>

          <a
            href="/bang-gia"
            target="_blank"
            rel="noreferrer"
            onClick={() => clearSheetProductsCache()}
            className={
              isCyber
                ? 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3.5 text-xs font-bold text-white shadow-[0_0_16px_rgba(6,182,212,0.35)] hover:from-cyan-400 hover:to-teal-400'
                : 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700'
            }
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Mở /bang-gia</span>
          </a>
        </div>
      </div>

      {/* Báo lỗi (nếu Apps Script chưa deploy bản mới hoặc lỗi mạng) */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>{error}</p>
            {/Action không hợp lệ/i.test(error) && (
              <p className="font-normal opacity-90">
                Gợi ý: Hãy dán bản <code>apps-script/Code.gs</code> mới nhất vào Apps Script và
                chọn <strong>Deploy → Manage deployments → New version</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Danh sách thẻ sản phẩm chỉnh sửa */}
      {loading && rows.length === 0 ? (
        <div className="grid min-h-[240px] place-items-center rounded-2xl border border-dashed border-slate-200 text-xs font-semibold text-slate-400 dark:border-white/10">
          Đang tải bảng giá từ Google Sheet...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 py-14 text-center text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-zinc-400">
          Không có sản phẩm nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredGroups.map((group) => (
            <ProductEditCard
              key={group.id}
              group={group}
              drafts={drafts}
              isCyber={isCyber}
              busy={saving}
              readOnly={readOnly}
              onPatchRow={handlePatchRow}
              onPatchGroup={handlePatchGroup}
              onRequestAddVariant={setAddTarget}
              onRequestDeleteVariant={setDeleteTarget}
              onToast={onToast}
            />
          ))}
        </div>
      )}

      {/* Thanh Lưu hàng loạt ghim dưới đáy */}
      {!readOnly && dirtyFieldCount > 0 && (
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
                Đang có <strong className="num text-amber-600 dark:text-amber-400">{dirtyFieldCount}</strong>{' '}
                ô thay đổi ({dirtyRowCount} dòng)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDrafts({})}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:bg-white/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hủy
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveBatch(false)}
                className={
                  isCyber
                    ? 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 text-xs font-extrabold text-white shadow-[0_0_18px_rgba(6,182,212,0.4)] transition hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50'
                    : 'inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50'
                }
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : `Lưu ${dirtyFieldCount} thay đổi`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal thêm sản phẩm mới (chỉ kích hoạt khi tab đang hiển thị để tránh bắt nhầm phím Esc) */}
      {isActive && addProductOpen && (
        <AddProductDialog
          saving={saving}
          initialDraft={addProductDraft}
          onDraftChange={setAddProductDraft}
          onSubmit={(payload) => void handleAddProduct(payload)}
          onClose={() => setAddProductOpen(false)}
          onCancel={() => {
            setAddProductDraft(null);
            setAddProductOpen(false);
          }}
        />
      )}

      {/* Modal thêm kỳ hạn */}
      {isActive && addTarget && (
        <AddVariantDialog
          group={addTarget}
          saving={saving}
          initialDraft={addVariantDrafts[addTarget.id] ?? null}
          onDraftChange={(draft) =>
            setAddVariantDrafts((prev) => ({ ...prev, [addTarget.id]: draft }))
          }
          onSubmit={(payload) => void handleAddVariant(payload)}
          onClose={() => setAddTarget(null)}
          onCancel={() => {
            clearVariantDraft(addTarget.id);
            setAddTarget(null);
          }}
        />
      )}

      {/* Modal xác nhận xóa kỳ hạn */}
      {isActive && deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
          onMouseDown={deleteBackdrop.onMouseDown}
          onClick={deleteBackdrop.onClick}
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận xóa kỳ hạn"
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl dark:border-rose-500/35 dark:bg-zinc-900">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                <Trash2 className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Xóa kỳ hạn này khỏi Google Sheet?
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  <strong>{deleteTarget.name}</strong> —{' '}
                  <strong>{deleteTarget.duration}</strong> (hàng {deleteTarget.row}, #{deleteTarget.stt}).
                  Các ô gộp và STT sẽ được tự động cập nhật lại.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmDeleteVariant()}
                className="h-10 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {saving ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xử lý xung đột khi sửa đồng thời trên Sheet */}
      {isActive && conflictState && (
        <ConflictDialog
          conflicts={conflictState.conflicts}
          canForceOverwrite={Boolean(conflictState.pendingUpdates)}
          saving={saving}
          onAcceptSheet={handleAcceptSheetConflict}
          onForceOverwrite={() => void handleSaveBatch(true)}
          onClose={() => setConflictState(null)}
        />
      )}

      {/* Modal xem nhật ký Price_Log */}
      {isActive && logModalOpen && <PriceLogModal logs={logs} onClose={() => setLogModalOpen(false)} />}
    </div>
  );
}
