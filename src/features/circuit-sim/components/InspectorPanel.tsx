import { RotateCw, Trash2, Zap, Activity, AlertTriangle, ToggleLeft } from 'lucide-react';
import { CATALOG_MAP, PROBE_COLORS } from '../data/catalog';
import type {
  AnalogSolveResult,
  CircuitComponent,
  DigitalStepResult,
} from '../types';

interface InspectorPanelProps {
  component: CircuitComponent | null;
  selectedWireId: string | null;
  analogResult: AnalogSolveResult | null;
  digitalResult: DigitalStepResult | null;
  onUpdate: (id: string, patch: Partial<CircuitComponent>) => void;
  onRotate: (id: string) => void;
  onDeleteComponent: (id: string) => void;
  onDeleteWire: (id: string) => void;
}

function formatCurrent(amps: number): string {
  const abs = Math.abs(amps);
  if (abs === 0) return '0.00 mA';
  if (abs >= 1) return `${amps.toFixed(3)} A`;
  if (abs >= 1e-3) return `${(amps * 1e3).toFixed(2)} mA`;
  return `${(amps * 1e6).toFixed(1)} µA`;
}

function formatPower(watts: number): string {
  const abs = Math.abs(watts);
  if (abs >= 1) return `${watts.toFixed(3)} W`;
  if (abs >= 1e-3) return `${(watts * 1e3).toFixed(2)} mW`;
  return `${(watts * 1e6).toFixed(1)} µW`;
}

export function InspectorPanel({
  component,
  selectedWireId,
  analogResult,
  digitalResult,
  onUpdate,
  onRotate,
  onDeleteComponent,
  onDeleteWire,
}: InspectorPanelProps) {
  if (selectedWireId && !component) {
    const wireV = analogResult?.wireVoltages[selectedWireId];
    const wireI = analogResult?.wireCurrents[selectedWireId];
    const wireLogic = digitalResult?.wireLevels[selectedWireId];

    return (
      <div className="flex h-full flex-col gap-4 p-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Dây dẫn
            </p>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Đoạn dây #{selectedWireId.slice(-4)}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onDeleteWire(selectedWireId)}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-400 dark:hover:bg-rose-500/25"
            title="Xóa dây (Delete)"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa
          </button>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <Activity className="h-3.5 w-3.5 text-indigo-500" />
            Thông số đo tức thời
          </div>
          {wireV !== undefined && (
            <div className="flex justify-between">
              <span className="text-slate-500">Điện thế nút (V):</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {wireV.toFixed(3)} V
              </span>
            </div>
          )}
          {wireI !== undefined && (
            <div className="flex justify-between">
              <span className="text-slate-500">Dòng ước lượng:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {formatCurrent(wireI)}
              </span>
            </div>
          )}
          {wireLogic !== undefined && (
            <div className="flex justify-between">
              <span className="text-slate-500">Mức Logic:</span>
              <span
                className={`font-mono font-bold ${
                  wireLogic === 1
                    ? 'text-emerald-500'
                    : wireLogic === 0
                      ? 'text-slate-500'
                      : 'text-amber-500'
                }`}
              >
                {wireLogic === 1 ? '1 (HIGH)' : wireLogic === 0 ? '0 (LOW)' : 'X (Floating)'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!component) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-5 text-center text-xs text-slate-500 dark:text-slate-400">
        <Zap className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-700" />
        <p className="font-semibold text-slate-700 dark:text-slate-300">Chưa chọn linh kiện</p>
        <p className="mt-1 leading-relaxed">
          Bấm vào một linh kiện hoặc dây dẫn trên bảng vẽ để chỉnh thông số và xem giá trị đo tức
          thời.
        </p>
        <div className="mt-4 w-full space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-[11px] dark:border-slate-800 dark:bg-slate-900/50">
          <p className="font-semibold text-slate-700 dark:text-slate-300">Phím tắt nhanh:</p>
          <p>• <kbd className="rounded bg-slate-200 px-1 dark:bg-slate-800">R</kbd> Xoay linh kiện 90°</p>
          <p>• <kbd className="rounded bg-slate-200 px-1 dark:bg-slate-800">Del</kbd> Xóa đối tượng chọn</p>
          <p>• <kbd className="rounded bg-slate-200 px-1 dark:bg-slate-800">Space + Kéo</kbd> Di chuyển vùng vẽ</p>
          <p>• <kbd className="rounded bg-slate-200 px-1 dark:bg-slate-800">Esc</kbd> Hủy lệnh nối dây</p>
          <p>• <kbd className="rounded bg-slate-200 px-1 dark:bg-slate-800">Ctrl+Z/Y</kbd> Hoàn tác / Làm lại</p>
        </div>
      </div>
    );
  }

  const meta = CATALOG_MAP.get(component.type);
  const analogReading = analogResult?.readings[component.id];
  const probeV = analogResult?.probeValues[component.id];
  const probeLogic = digitalResult?.probeValues[component.id];

  // Helper cho đơn vị điện trở (Ω / kΩ / MΩ)
  const rVal = component.value ?? 1000;
  const rUnit = rVal >= 1e6 ? 'MΩ' : rVal >= 1e3 ? 'kΩ' : 'Ω';
  const rMultiplier = rUnit === 'MΩ' ? 1e6 : rUnit === 'kΩ' ? 1e3 : 1;
  const rDisplay = Number((rVal / rMultiplier).toPrecision(6));

  // Helper cho đơn vị tụ điện (µF / mF)
  const cVal = component.value ?? 0.001;
  const cUnit = cVal >= 1e-3 ? 'mF' : 'µF';
  const cMultiplier = cUnit === 'mF' ? 1e-3 : 1e-6;
  const cDisplay = Number((cVal / cMultiplier).toPrecision(6));

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">
            {meta?.name ?? component.type}
          </p>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{component.label}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onRotate(component.id)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Xoay 90° (R)"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteComponent(component.id)}
            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400"
            title="Xóa linh kiện (Delete)"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Label */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Nhãn hiển thị
        </label>
        <input
          type="text"
          value={component.label}
          onChange={(e) => onUpdate(component.id, { label: e.target.value })}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {/* Value Editors by Type */}
      {component.type === 'dc_source' && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Điện áp nguồn (V)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="0.5"
              min="0"
              max="240"
              value={component.value ?? 9}
              onChange={(e) =>
                onUpdate(component.id, { value: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <span className="text-xs font-bold text-slate-500">V</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {[3.3, 5, 9, 12, 24].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onUpdate(component.id, { value: v })}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-500/20"
              >
                {v}V
              </button>
            ))}
          </div>
        </div>
      )}

      {component.type === 'resistor' && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Giá trị điện trở
          </label>
          <div className="flex gap-1.5">
            <input
              type="number"
              step="any"
              min="0.1"
              value={rDisplay}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n > 0) {
                  onUpdate(component.id, { value: n * rMultiplier });
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <select
              value={rUnit}
              onChange={(e) => {
                const nextMult =
                  e.target.value === 'MΩ' ? 1e6 : e.target.value === 'kΩ' ? 1e3 : 1;
                onUpdate(component.id, { value: rDisplay * nextMult });
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="Ω">Ω</option>
              <option value="kΩ">kΩ</option>
              <option value="MΩ">MΩ</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {[
              { label: '220Ω', val: 220 },
              { label: '330Ω', val: 330 },
              { label: '1kΩ', val: 1000 },
              { label: '4.7kΩ', val: 4700 },
              { label: '10kΩ', val: 10000 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onUpdate(component.id, { value: p.val })}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {component.type === 'capacitor' && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Điện dung tụ điện
          </label>
          <div className="flex gap-1.5">
            <input
              type="number"
              step="any"
              min="0.1"
              value={cDisplay}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n > 0) {
                  onUpdate(component.id, { value: n * cMultiplier });
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <select
              value={cUnit}
              onChange={(e) => {
                const nextMult = e.target.value === 'mF' ? 1e-3 : 1e-6;
                onUpdate(component.id, { value: cDisplay * nextMult });
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="µF">µF</option>
              <option value="mF">mF</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {[
              { label: '100µF', val: 100e-6 },
              { label: '470µF', val: 470e-6 },
              { label: '1000µF', val: 1000e-6 },
              { label: '2.2mF', val: 2.2e-3 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onUpdate(component.id, { value: p.val })}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {component.type === 'clock' && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span>Tần số xung nhịp</span>
            <span className="font-mono text-indigo-500">{(component.value ?? 1).toFixed(1)} Hz</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="10"
            step="0.5"
            value={component.value ?? 1}
            onChange={(e) => onUpdate(component.id, { value: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </div>
      )}

      {(component.type === 'switch' || component.type === 'logic_input') && (
        <button
          type="button"
          onClick={() => onUpdate(component.id, { state: !component.state })}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
            component.state
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          <ToggleLeft className="h-4 w-4" />
          {component.type === 'switch'
            ? component.state
              ? 'Công tắc: ĐANG ĐÓNG (Bấm để ngắt)'
              : 'Công tắc: ĐANG MỞ (Bấm để đóng)'
            : component.state
              ? 'Mức logic: 1 (HIGH) — Bấm đổi 0'
              : 'Mức logic: 0 (LOW) — Bấm đổi 1'}
        </button>
      )}

      {(component.type === 'voltage_probe' || component.type === 'logic_probe') && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Màu kênh Oscilloscope
          </label>
          <div className="flex gap-2">
            {PROBE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => onUpdate(component.id, { probeColor: color })}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  component.probeColor === color
                    ? 'scale-110 border-slate-900 dark:border-white'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Chọn màu ${color}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Live Measurements */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
          <Activity className="h-3.5 w-3.5 text-indigo-500" />
          Thông số đo tức thời
        </div>

        {analogReading && (
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Hiệu điện thế (V):</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {analogReading.voltageDrop.toFixed(3)} V
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cường độ dòng (I):</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {formatCurrent(analogReading.current)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Công suất (P):</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {formatPower(analogReading.power)}
              </span>
            </div>
            {analogReading.ledBurned && (
              <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-500/15 p-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Cảnh báo: LED quá dòng (&gt; 30mA), hãy tăng điện trở hạn dòng!</span>
              </div>
            )}
          </div>
        )}

        {probeV !== undefined && (
          <div className="flex justify-between">
            <span className="text-slate-500">Điện áp đo được:</span>
            <span className="font-mono font-bold text-amber-500">{probeV.toFixed(3)} V</span>
          </div>
        )}

        {probeLogic !== undefined && (
          <div className="flex justify-between">
            <span className="text-slate-500">Tín hiệu đo được:</span>
            <span className="font-mono font-bold text-emerald-500">
              {Number.isNaN(probeLogic) ? 'X (Floating)' : `${probeLogic} (${probeLogic === 1 ? 'HIGH' : 'LOW'})`}
            </span>
          </div>
        )}

        {digitalResult && meta && (
          <div className="space-y-1 pt-1">
            {meta.pins.map((pin) => {
              const lvl = digitalResult.pinLevels[`${component.id}:${pin.id}`] ?? 'X';
              return (
                <div key={pin.id} className="flex justify-between">
                  <span className="text-slate-500">Chân {pin.label}:</span>
                  <span
                    className={`font-mono font-bold ${
                      lvl === 1
                        ? 'text-emerald-500'
                        : lvl === 0
                          ? 'text-slate-500'
                          : 'text-amber-500'
                    }`}
                  >
                    {lvl}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
