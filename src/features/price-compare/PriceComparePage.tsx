import {
  Award,
  ClipboardPaste,
  Droplets,
  Package,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import { formatNum, formatVnd } from '../../lib/format';
import {
  parseQuickText,
  parseShorthandPrice,
  rankCompareItems,
  UNIT_GROUPS,
  type CompareItemInput,
  type UnitGroupId,
} from './lib/priceCompare';

interface PresetData {
  id: string;
  label: string;
  desc: string;
  group: UnitGroupId;
  displayId: string;
  items: Array<Omit<CompareItemInput, 'id'>>;
}

const PRESETS: PresetData[] = [
  {
    id: 'bottles',
    label: 'Dung tích chai (ml)',
    desc: '150ml · 320ml · 600ml · 750ml',
    group: 'volume',
    displayId: '100ml',
    items: [
      { name: 'Chai nhỏ 150ml', priceText: '68k', qtyText: '150', unitId: 'ml', packCountText: '1' },
      { name: 'Chai vừa 320ml', priceText: '86,4k', qtyText: '320', unitId: 'ml', packCountText: '1' },
      { name: 'Chai lớn 600ml', priceText: '118,4k', qtyText: '600', unitId: 'ml', packCountText: '1' },
      { name: 'Chai đại 750ml', priceText: '166,4k', qtyText: '750', unitId: 'ml', packCountText: '1' },
    ],
  },
  {
    id: 'milk',
    label: 'Mua sữa (Lốc / Thùng / 1L)',
    desc: '4×180ml · 48×180ml · Hộp 1 lít',
    group: 'volume',
    displayId: '1l',
    items: [
      { name: 'Lốc 4 hộp 180ml', priceText: '32k', qtyText: '180', unitId: 'ml', packCountText: '4' },
      { name: 'Thùng 48 hộp 180ml', priceText: '350k', qtyText: '180', unitId: 'ml', packCountText: '48' },
      { name: 'Hộp lẻ 1 lít', priceText: '38k', qtyText: '1', unitId: 'l', packCountText: '1' },
    ],
  },
  {
    id: 'sub',
    label: 'Gói dịch vụ (Tháng / Năm)',
    desc: '1 tháng 45k · 6T 240k · 1 năm 420k',
    group: 'duration',
    displayId: '1month',
    items: [
      { name: 'Gói 1 tháng', priceText: '45k', qtyText: '1', unitId: 'month', packCountText: '1' },
      { name: 'Gói 6 tháng', priceText: '240k', qtyText: '6', unitId: 'month', packCountText: '1' },
      { name: 'Gói 1 năm', priceText: '420k', qtyText: '1', unitId: 'year', packCountText: '1' },
    ],
  },
];

const mkId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export default function PriceComparePage() {
  const [groupId, setGroupId] = useState<UnitGroupId>('volume');
  const [displayUnitId, setDisplayUnitId] = useState<string>('100ml');
  const [items, setItems] = useState<CompareItemInput[]>(() =>
    PRESETS[0].items.map((x, i) => ({ ...x, id: `init-${i}` })),
  );

  // Khung dán nhanh từ văn bản
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickText, setQuickText] = useState('150ml = 68k\n320ml = 86400đ\n600ml = 118,4k\n750ml = 166,4k');

  const group = UNIT_GROUPS[groupId];
  const displayUnit = group.displayUnits.find((d) => d.id === displayUnitId) ?? group.displayUnits[0];

  const handleGroupChange = (nextGroup: UnitGroupId) => {
    const meta = UNIT_GROUPS[nextGroup];
    setGroupId(nextGroup);
    setDisplayUnitId(meta.defaultDisplayId);
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        unitId: meta.defaultUnitId,
      })),
    );
  };

  const applyPreset = (p: PresetData) => {
    setGroupId(p.group);
    setDisplayUnitId(p.displayId);
    setItems(p.items.map((x) => ({ ...x, id: mkId() })));
  };

  const updateItem = (id: string, patch: Partial<CompareItemInput>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: mkId(), name: '', priceText: '', qtyText: '', unitId: group.defaultUnitId, packCountText: '1' },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length <= 2 ? prev : prev.filter((it) => it.id !== id)));
  };

  const resetAll = () => {
    setItems([
      { id: mkId(), name: '', priceText: '', qtyText: '', unitId: group.defaultUnitId, packCountText: '1' },
      { id: mkId(), name: '', priceText: '', qtyText: '', unitId: group.defaultUnitId, packCountText: '1' },
    ]);
  };

  const handleQuickParse = () => {
    const res = parseQuickText(quickText, groupId);
    if (res.items.length === 0) return;
    setGroupId(res.group);
    setDisplayUnitId(UNIT_GROUPS[res.group].defaultDisplayId);
    setItems(res.items);
    setQuickOpen(false);
  };

  const summary = useMemo(
    () => rankCompareItems(items, groupId, displayUnitId),
    [items, groupId, displayUnitId],
  );

  return (
    <div className="space-y-5">
      {/* 3 Ví dụ mẫu (Presets) */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {PRESETS.map((p, idx) => {
          const Icon = idx === 0 ? Droplets : idx === 1 ? Package : Sparkles;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-teal-400 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-teal-500/60"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{p.label}</span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Chọn 4 nhóm đơn vị & đơn vị quy đổi chuẩn */}
      <Card className="space-y-3 !p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(['volume', 'weight', 'count', 'duration'] as const).map((gid) => {
              const active = groupId === gid;
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => handleGroupChange(gid)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-gray-800 dark:text-slate-300'
                  }`}
                >
                  {UNIT_GROUPS[gid].shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {group.displayUnits.length > 1 && (
              <SlidingTrack
                activeIndex={group.displayUnits.findIndex((du) => du.id === displayUnit.id)}
                measureKey={group.id}
                className="ktit-seg-track flex items-center gap-1 text-xs"
              >
                {group.displayUnits.map((du) => (
                  <button
                    key={du.id}
                    type="button"
                    onClick={() => setDisplayUnitId(du.id)}
                    className={`ktit-seg-btn px-2.5 py-1${
                      displayUnit.id === du.id ? ' is-active' : ''
                    }`}
                  >
                    {du.label}
                  </button>
                ))}
              </SlidingTrack>
            )}

            <button
              type="button"
              onClick={() => setQuickOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
            >
              <ClipboardPaste className="h-3.5 w-3.5" /> Dán nhanh
            </button>
          </div>
        </div>

        {/* Khung Dán nhanh từ văn bản */}
        {quickOpen && (
          <div className="space-y-2.5 rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 dark:border-teal-500/25 dark:bg-teal-500/5">
            <div className="flex items-center justify-between text-xs font-semibold text-teal-800 dark:text-teal-200">
              <span>Nhập hoặc dán mỗi dòng 1 lựa chọn (VD: 600ml = 118,4k hoặc 4x180ml = 32k)</span>
              <button type="button" onClick={() => setQuickOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={4}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              className="num w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-medium focus:border-teal-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleQuickParse}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
            >
              Tách thành danh sách so sánh
            </button>
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Danh sách lựa chọn cần so sánh */}
        <div className="min-w-0 space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Danh sách sản phẩm ({items.length})
            </span>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Nhập mới
            </button>
          </div>

          {items.map((item, idx) => {
            const parsedPrice = parseShorthandPrice(item.priceText);
            return (
              <Card key={item.id} className="space-y-3 !p-4">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                    placeholder={`Lựa chọn ${idx + 1} (VD: Chai vừa, Túi refill...)`}
                    className="w-full bg-transparent text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none dark:text-white"
                  />
                  {items.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Xóa lựa chọn"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  {/* Giá bán (nhập tắt 68k, 118,4k, 1,2tr) */}
                  <div className="sm:col-span-5">
                    <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                      <span>Giá bán</span>
                      {parsedPrice > 0 && (
                        <span className="num font-semibold text-teal-600 dark:text-teal-400">
                          {formatVnd(parsedPrice)}
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={item.priceText}
                      onChange={(e) => updateItem(item.id, { priceText: e.target.value })}
                      placeholder="VD: 68k, 118,4k..."
                      className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>

                  {/* Định lượng + Đơn vị */}
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Định lượng &amp; Đơn vị</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.qtyText}
                        onChange={(e) => updateItem(item.id, { qtyText: e.target.value.replace(/[^\d.,]/g, '') })}
                        placeholder="600"
                        className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold focus:border-teal-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                      />
                      <select
                        value={item.unitId}
                        onChange={(e) => updateItem(item.id, { unitId: e.target.value })}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold focus:border-teal-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                      >
                        {group.units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Số lượng đóng gói SL x (Combo/Lốc) */}
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">SL ×</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={item.packCountText}
                      onChange={(e) =>
                        updateItem(item.id, { packCountText: e.target.value.replace(/\D/g, '').slice(0, 4) })
                      }
                      placeholder="1"
                      className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center text-sm font-bold focus:border-teal-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>
                </div>
              </Card>
            );
          })}

          <button
            type="button"
            onClick={addItem}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 py-3 text-xs font-bold text-slate-600 transition-colors hover:border-teal-500 hover:text-teal-600 dark:border-gray-700 dark:bg-gray-900/50 dark:text-slate-300"
          >
            <Plus className="h-4 w-4" /> Thêm lựa chọn so sánh
          </button>
        </div>

        {/* Cột phải: Kết luận Hời nhất & Bảng xếp hạng trực quan */}
        <div className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:col-span-6 lg:self-start">
          {summary ? (
            <>
              {/* Banner Kết Luận HỜI NHẤT */}
              <section
                aria-live="polite"
                className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-600/20 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold uppercase">
                      <Award className="h-3.5 w-3.5 text-amber-200" /> Lựa chọn hời nhất
                    </span>
                    <h2 className="mt-2.5 text-xl font-extrabold sm:text-2xl">{summary.best.label}</h2>
                    <div className="num mt-1 text-2xl font-extrabold text-amber-200 sm:text-3xl">
                      ~{formatVnd(summary.best.normalizedPrice)}{' '}
                      <span className="text-sm font-semibold text-emerald-100">{displayUnit.label}</span>
                    </div>
                  </div>
                </div>

                {summary.ranked.length >= 2 && summary.cheaperPercent > 0.05 && (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-black/15 p-3 text-xs">
                    <div>
                      <div className="text-emerald-100">Rẻ hơn phương án đắt nhất</div>
                      <div className="num mt-0.5 text-lg font-extrabold text-white">
                        -{formatNum(summary.cheaperPercent, 1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-100">Tiết kiệm quy đổi cùng mức</div>
                      <div className="num mt-0.5 text-lg font-extrabold text-amber-200">
                        {formatVnd(summary.savingAmount)}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Bảng xếp hạng từ Hời nhất -> Đắt nhất */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Scale className="h-4 w-4" /> Xếp hạng đơn giá (Hời nhất → Đắt nhất)
                  </span>
                </div>

                <ul className="space-y-3">
                  {summary.ranked.map((item, idx) => (
                    <li
                      key={item.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        item.isBest
                          ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-500/10'
                          : item.isWorst
                            ? 'border-rose-200 bg-rose-50/40 dark:border-rose-500/25 dark:bg-rose-500/5'
                            : 'border-slate-100 bg-slate-50/60 dark:border-gray-800 dark:bg-gray-800/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="num text-xs font-extrabold text-slate-400">#{idx + 1}</span>
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {item.label}
                            </span>
                            {item.isBest && (
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                Hời nhất
                              </span>
                            )}
                            {item.isWorst && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
                                Đắt nhất
                              </span>
                            )}
                          </div>
                          <div className="num mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {item.specText} · Giá bán: <strong>{formatVnd(item.price)}</strong>
                          </div>
                        </div>

                        <div className="num text-right">
                          <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {formatVnd(item.normalizedPrice)}{' '}
                            <span className="text-[11px] font-medium text-slate-400">{displayUnit.label}</span>
                          </div>
                          {!item.isBest && (
                            <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                              +{formatNum(item.diffPercent, 1)}% so với hời nhất
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Thanh ngang so sánh tỷ lệ đơn giá */}
                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-gray-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            item.isBest ? 'bg-emerald-500' : item.isWorst ? 'bg-rose-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${Math.max(8, item.barPercent)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          ) : (
            <Card className="grid min-h-[260px] place-items-center text-center">
              <div>
                <Scale className="mx-auto h-10 w-10 text-teal-400" />
                <p className="mt-3 text-base font-bold text-slate-700 dark:text-slate-200">
                  Nhập giá bán &amp; định lượng để so sánh
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Hỗ trợ gõ tắt như 68k, 118,4k, 1,2tr hoặc bấm chọn 1 ví dụ mẫu phía trên.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
