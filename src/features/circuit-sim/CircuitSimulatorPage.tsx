import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Download,
  FolderOpen,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  StepForward,
  Trash2,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import { CATALOG, PROBE_COLORS } from './data/catalog';
import { CIRCUIT_PRESETS, cloneDocument } from './data/presets';
import { solveAnalogCircuit } from './engine/analogEngine';
import { createInitialDigitalState, stepDigitalCircuit } from './engine/digitalEngine';
import { useCircuitHistory } from './hooks/useCircuitHistory';
import { InspectorPanel } from './components/InspectorPanel';
import {
  OscilloscopeDock,
  type ScopeChannel,
  type ScopeSample,
} from './components/OscilloscopeDock';
import { SchematicCanvas } from './components/SchematicCanvas';
import type {
  AnalogSolveResult,
  CircuitComponent,
  CircuitDocument,
  CircuitMode,
  ComponentType,
  DigitalInternalState,
  DigitalStepResult,
  WirePoint,
} from './types';

const MAX_SCOPE_SAMPLES = 800;

export default function CircuitSimulatorPage() {
  const {
    doc,
    canUndo,
    canRedo,
    commit,
    replacePresent,
    pushSnapshot,
    undo,
    redo,
    loadDocument,
  } = useCircuitHistory();

  const [isRunning, setIsRunning] = useState(true);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [scopeOpen, setScopeOpen] = useState(true);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [analogResult, setAnalogResult] = useState<AnalogSolveResult | null>(null);
  const [digitalResult, setDigitalResult] = useState<DigitalStepResult | null>(null);

  const capVoltagesRef = useRef<Record<string, number>>({});
  const digitalStateRef = useRef<DigitalInternalState>(createInitialDigitalState(doc.components));
  const simTimeRef = useRef(0);
  const scopeSamplesRef = useRef<ScopeSample[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const pushScopeSample = useCallback((t: number, values: Record<string, number>) => {
    const arr = scopeSamplesRef.current;
    arr.push({ t, values });
    if (arr.length > MAX_SCOPE_SAMPLES) {
      arr.splice(0, arr.length - MAX_SCOPE_SAMPLES);
    }
  }, []);

  const runSingleStep = useCallback(
    (dtSec: number) => {
      const currentDoc = docRef.current;
      simTimeRef.current += dtSec;

      if (currentDoc.mode === 'analog') {
        const res = solveAnalogCircuit(
          currentDoc.components,
          currentDoc.wires,
          capVoltagesRef.current,
          dtSec,
        );
        capVoltagesRef.current = res.capacitorVoltages;
        setAnalogResult(res);
        setDigitalResult(null);
        pushScopeSample(simTimeRef.current, res.probeValues);
      } else {
        const res = stepDigitalCircuit(
          currentDoc.components,
          currentDoc.wires,
          digitalStateRef.current,
          dtSec,
        );
        digitalStateRef.current = res.state;
        setDigitalResult(res);
        setAnalogResult(null);
        pushScopeSample(simTimeRef.current, res.probeValues);
      }
    },
    [pushScopeSample],
  );

  const resetSimulation = useCallback(
    (targetDoc?: CircuitDocument) => {
      const d = targetDoc ?? docRef.current;
      capVoltagesRef.current = {};
      digitalStateRef.current = createInitialDigitalState(d.components);
      simTimeRef.current = 0;
      scopeSamplesRef.current = [];
      if (d.mode === 'analog') {
        const res = solveAnalogCircuit(d.components, d.wires, {}, 0.01);
        capVoltagesRef.current = res.capacitorVoltages;
        setAnalogResult(res);
        setDigitalResult(null);
      } else {
        const res = stepDigitalCircuit(d.components, d.wires, digitalStateRef.current, 0);
        digitalStateRef.current = res.state;
        setDigitalResult(res);
        setAnalogResult(null);
      }
    },
    [],
  );

  // Chạy 1 bước ngay khi tải mạch hoặc đổi chế độ để hiển thị tức thì
  useEffect(() => {
    if (doc.mode === 'analog') {
      const res = solveAnalogCircuit(doc.components, doc.wires, capVoltagesRef.current, 0.005);
      setAnalogResult(res);
      setDigitalResult(null);
    } else {
      const res = stepDigitalCircuit(doc.components, doc.wires, digitalStateRef.current, 0);
      digitalStateRef.current = res.state;
      setDigitalResult(res);
      setAnalogResult(null);
    }
  }, [doc]);

  // Vòng lặp mô phỏng thời gian thực (ổn định 30Hz physics, tự tạm dừng khi ẩn tab)
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      runSingleStep(0.033);
    }, 33);
    return () => window.clearInterval(timer);
  }, [isRunning, runSingleStep]);

  // Phím tắt toàn cục: R (xoay), Delete/Backspace (xóa), Ctrl+Z / Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key.toLowerCase() === 'r' && selectedComponentId) {
        e.preventDefault();
        commit((prev) => ({
          ...prev,
          components: prev.components.map((c) =>
            c.id === selectedComponentId ? { ...c, rotation: (c.rotation + 90) % 360 } : c,
          ),
        }));
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedComponentId) {
          e.preventDefault();
          const delId = selectedComponentId;
          setSelectedComponentId(null);
          commit((prev) => ({
            ...prev,
            components: prev.components.filter((c) => c.id !== delId),
          }));
        } else if (selectedWireId) {
          e.preventDefault();
          const delWire = selectedWireId;
          setSelectedWireId(null);
          commit((prev) => ({
            ...prev,
            wires: prev.wires.filter((w) => w.id !== delWire),
          }));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedComponentId, selectedWireId, commit, undo, redo]);

  const toolboxItems = useMemo(
    () => CATALOG.filter((item) => item.mode === doc.mode),
    [doc.mode],
  );

  const selectedComponent = useMemo(
    () => doc.components.find((c) => c.id === selectedComponentId) ?? null,
    [doc.components, selectedComponentId],
  );

  const scopeChannels: ScopeChannel[] = useMemo(() => {
    return doc.components
      .filter((c) => c.type === 'voltage_probe' || c.type === 'logic_probe')
      .slice(0, 4)
      .map((c, idx) => ({
        id: c.id,
        label: c.label,
        color: c.probeColor ?? PROBE_COLORS[idx % PROBE_COLORS.length],
      }));
  }, [doc.components]);

  const handleSwitchMode = (nextMode: CircuitMode) => {
    if (nextMode === doc.mode) return;
    const defaultPreset = CIRCUIT_PRESETS.find((p) => p.mode === nextMode);
    if (defaultPreset) {
      const cloned = cloneDocument(defaultPreset.document);
      loadDocument(cloned);
      setSelectedComponentId(null);
      setSelectedWireId(null);
      resetSimulation(cloned);
      showToast(`Đã chuyển sang chế độ ${nextMode === 'analog' ? 'Mạch Analog' : 'Mạch Logic Digital'}`);
    }
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = CIRCUIT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cloned = cloneDocument(preset.document);
    loadDocument(cloned);
    setSelectedComponentId(null);
    setSelectedWireId(null);
    setPresetMenuOpen(false);
    resetSimulation(cloned);
    setIsRunning(true);
    showToast(`Đã nạp mạch mẫu: ${preset.name}`);
  };

  const handleAddComponent = (type: ComponentType, x = 320, y = 220) => {
    const meta = CATALOG.find((c) => c.type === type);
    if (!meta) return;
    const count = doc.components.filter((c) => c.type === type).length + 1;
    const probeCount = doc.components.filter(
      (c) => c.type === 'voltage_probe' || c.type === 'logic_probe',
    ).length;

    const newComp: CircuitComponent = {
      id: `${type}_${Date.now().toString(36)}`,
      type,
      label: `${meta.shortLabel}${count}`,
      x,
      y,
      rotation: 0,
      value: meta.defaultValue,
      state: meta.defaultState,
      probeColor:
        type === 'voltage_probe' || type === 'logic_probe'
          ? PROBE_COLORS[probeCount % PROBE_COLORS.length]
          : undefined,
    };

    commit((prev) => ({
      ...prev,
      components: [...prev.components, newComp],
    }));
    setSelectedComponentId(newComp.id);
    setSelectedWireId(null);
  };

  const handleUpdateComponent = (id: string, patch: Partial<CircuitComponent>) => {
    commit((prev) => ({
      ...prev,
      components: prev.components.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleRotateComponent = (id: string) => {
    commit((prev) => ({
      ...prev,
      components: prev.components.map((c) =>
        c.id === id ? { ...c, rotation: (c.rotation + 90) % 360 } : c,
      ),
    }));
  };

  const handleDeleteComponent = (id: string) => {
    setSelectedComponentId(null);
    commit((prev) => ({
      ...prev,
      components: prev.components.filter((c) => c.id !== id),
    }));
  };

  const handleDeleteWire = (id: string) => {
    setSelectedWireId(null);
    commit((prev) => ({
      ...prev,
      wires: prev.wires.filter((w) => w.id !== id),
    }));
  };

  const handleToggleInteractive = (id: string) => {
    commit((prev) => ({
      ...prev,
      components: prev.components.map((c) => (c.id === id ? { ...c, state: !c.state } : c)),
    }));
  };

  const handleAddWire = (points: WirePoint[]) => {
    commit((prev) => ({
      ...prev,
      wires: [...prev.wires, { id: `w_${Date.now().toString(36)}`, points }],
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ktit-circuit-${doc.mode}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file JSON mạch điện');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CircuitDocument;
        if (
          parsed &&
          (parsed.mode === 'analog' || parsed.mode === 'digital') &&
          Array.isArray(parsed.components) &&
          Array.isArray(parsed.wires)
        ) {
          loadDocument(parsed);
          resetSimulation(parsed);
          setSelectedComponentId(null);
          setSelectedWireId(null);
          showToast('Đã nhập mạch từ file JSON thành công');
        } else {
          showToast('File JSON không đúng định dạng mạch KTIT');
        }
      } catch {
        showToast('Không thể đọc file JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearCanvas = () => {
    const emptyDoc: CircuitDocument = { mode: doc.mode, components: [], wires: [] };
    loadDocument(emptyDoc);
    resetSimulation(emptyDoc);
    setSelectedComponentId(null);
    setSelectedWireId(null);
    showToast('Đã xóa sạch bảng vẽ');
  };

  const warnings = analogResult?.warnings ?? [];

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[620px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      {/* ==================== TOP IDE BAR ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/80">
        {/* Mode Switcher */}
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => handleSwitchMode('analog')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                doc.mode === 'analog'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Mạch Analog
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('digital')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                doc.mode === 'digital'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Logic Digital
            </button>
          </div>

          {/* Presets Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPresetMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FolderOpen className="h-3.5 w-3.5 text-indigo-500" />
              Mạch mẫu (6)
            </button>

            {presetMenuOpen && (
              <div className="absolute left-0 z-50 mt-1.5 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-500">
                  Nhóm Mạch Analog (MNA)
                </p>
                {CIRCUIT_PRESETS.filter((p) => p.mode === 'analog').map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleLoadPreset(p.id)}
                    className="w-full rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.description}
                    </div>
                  </button>
                ))}
                <div className="my-1.5 border-t border-slate-200 dark:border-slate-800" />
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                  Nhóm Mạch Logic Digital
                </p>
                {CIRCUIT_PRESETS.filter((p) => p.mode === 'digital').map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleLoadPreset(p.id)}
                    className="w-full rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.description}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Simulation Playback Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
              isRunning
                ? 'bg-amber-500 hover:bg-amber-600'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? 'Pause' : 'Play'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              runSingleStep(doc.mode === 'analog' ? 0.05 : 0.25);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Chạy từng bước (Step)"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step
          </button>

          <button
            type="button"
            onClick={() => resetSimulation()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Đặt lại trạng thái mô phỏng"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* File & Clear Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Xuất mạch ra file JSON"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Xuất JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Nhập mạch từ file JSON"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Nhập</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleClearCanvas}
            className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400"
            title="Xóa sạch bảng vẽ"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Warning / Toast Strip */}
      {warnings.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          {warnings.map((w, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {w.message}
            </span>
          ))}
        </div>
      )}

      {statusMessage && (
        <div className="border-b border-indigo-200 bg-indigo-50 px-3 py-1 text-center text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
          {statusMessage}
        </div>
      )}

      {/* ==================== MAIN WORKSPACE (3 COLUMNS) ==================== */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Toolbox */}
        <aside className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-white p-2 lg:w-52 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950">
          <div className="hidden px-1.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 lg:block">
            Kho linh kiện ({doc.mode === 'analog' ? 'Analog' : 'Digital'})
          </div>
          {toolboxItems.map((item) => (
            <button
              key={item.type}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/ktit-circuit-comp', item.type);
              }}
              onClick={() => handleAddComponent(item.type)}
              className="group flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-left transition hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10"
              title={item.description}
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                  {item.name}
                </div>
                <div className="hidden truncate text-[10px] text-slate-500 lg:block dark:text-slate-400">
                  {item.description}
                </div>
              </div>
              <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-500" />
            </button>
          ))}
        </aside>

        {/* Center Schematic Canvas */}
        <section className="relative min-h-[340px] flex-1" aria-label="Bản vẽ mạch điện">
          <SchematicCanvas
            doc={doc}
            analogResult={analogResult}
            digitalResult={digitalResult}
            selectedComponentId={selectedComponentId}
            selectedWireId={selectedWireId}
            isRunning={isRunning}
            onSelectComponent={setSelectedComponentId}
            onSelectWire={setSelectedWireId}
            onMoveComponentStart={() => pushSnapshot(doc)}
            onMoveComponent={(id, x, y) =>
              replacePresent((prev) => ({
                ...prev,
                components: prev.components.map((c) => (c.id === id ? { ...c, x, y } : c)),
              }))
            }
            onToggleInteractive={handleToggleInteractive}
            onAddWire={handleAddWire}
            onDropNewComponent={(type, x, y) => handleAddComponent(type, x, y)}
          />
        </section>

        {/* Right Inspector */}
        <aside className="shrink-0 border-t border-slate-200 bg-white lg:w-64 lg:border-t-0 lg:border-l dark:border-slate-800 dark:bg-slate-950">
          <InspectorPanel
            component={selectedComponent}
            selectedWireId={selectedWireId}
            analogResult={analogResult}
            digitalResult={digitalResult}
            onUpdate={handleUpdateComponent}
            onRotate={handleRotateComponent}
            onDeleteComponent={handleDeleteComponent}
            onDeleteWire={handleDeleteWire}
          />
        </aside>
      </div>

      {/* ==================== BOTTOM OSCILLOSCOPE DOCK ==================== */}
      <OscilloscopeDock
        mode={doc.mode}
        channels={scopeChannels}
        samplesRef={scopeSamplesRef}
        isOpen={scopeOpen}
        isRunning={isRunning}
        onToggleOpen={() => setScopeOpen((o) => !o)}
        onClearSamples={() => {
          scopeSamplesRef.current = [];
        }}
      />
    </div>
  );
}
