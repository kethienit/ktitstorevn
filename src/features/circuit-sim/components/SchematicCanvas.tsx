import { useEffect, useMemo, useRef, useState } from 'react';
import { getComponentPins } from '../data/catalog';
import { getPinWorldPos, pointOnOrthogonalSegment } from '../engine/unionFind';
import type {
  AnalogSolveResult,
  CircuitComponent,
  CircuitDocument,
  CircuitWire,
  DigitalStepResult,
  LogicLevel,
  WirePoint,
} from '../types';

const GRID = 20;
const snap = (v: number) => Math.round(v / GRID) * GRID;

interface SchematicCanvasProps {
  doc: CircuitDocument;
  analogResult: AnalogSolveResult | null;
  digitalResult: DigitalStepResult | null;
  selectedComponentId: string | null;
  selectedWireId: string | null;
  isRunning: boolean;
  onSelectComponent: (id: string | null) => void;
  onSelectWire: (id: string | null) => void;
  onMoveComponentStart: () => void;
  onMoveComponent: (id: string, x: number, y: number) => void;
  onToggleInteractive: (id: string) => void;
  onAddWire: (points: WirePoint[]) => void;
  onDropNewComponent: (type: CircuitComponent['type'], x: number, y: number) => void;
}

/** Chuyển điện thế thành màu dây trực quan (xanh dương/xám = 0V, đỏ/cam = áp cao) */
function voltageToColor(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return '#64748B';
  if (v <= 0.15) return '#3B82F6'; // 0V / GND xanh dương
  if (v < 3.5) return '#10B981'; // áp thấp xanh lá
  if (v < 7.5) return '#F59E0B'; // áp trung bình vàng cam
  return '#EF4444'; // áp cao đỏ
}

function logicToColor(lvl: LogicLevel | undefined): string {
  if (lvl === 1) return '#10B981';
  if (lvl === 0) return '#64748B';
  return '#F59E0B';
}

function buildOrthogonalPath(a: WirePoint, b: WirePoint): WirePoint[] {
  if (a.x === b.x || a.y === b.y) return [a, b];
  const midX = snap((a.x + b.x) / 2);
  if (midX !== a.x && midX !== b.x) {
    return [a, { x: midX, y: a.y }, { x: midX, y: b.y }, b];
  }
  return [a, { x: b.x, y: a.y }, b];
}

function pointsToSvgPath(pts: WirePoint[]): string {
  if (pts.length === 0) return '';
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

function formatShortVal(c: CircuitComponent): string {
  if (c.type === 'dc_source') return `${c.value ?? 9}V`;
  if (c.type === 'resistor') {
    const v = c.value ?? 1000;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}MΩ`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}kΩ`;
    return `${v}Ω`;
  }
  if (c.type === 'capacitor') {
    const v = c.value ?? 0.001;
    if (v >= 1e-3) return `${(v * 1e3).toFixed(1).replace(/\.0$/, '')}mF`;
    return `${Math.round(v * 1e6)}µF`;
  }
  if (c.type === 'clock') return `${(c.value ?? 1).toFixed(1)}Hz`;
  return '';
}

const SEVEN_SEG_MAP: Record<number, number[]> = {
  // [a, b, c, d, e, f, g]
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
  10: [1, 1, 1, 0, 1, 1, 1],
  11: [0, 0, 1, 1, 1, 1, 1],
  12: [1, 0, 0, 1, 1, 1, 0],
  13: [0, 1, 1, 1, 1, 0, 1],
  14: [1, 0, 0, 1, 1, 1, 1],
  15: [1, 0, 0, 0, 1, 1, 1],
};

export function SchematicCanvas({
  doc,
  analogResult,
  digitalResult,
  selectedComponentId,
  selectedWireId,
  isRunning,
  onSelectComponent,
  onSelectWire,
  onMoveComponentStart,
  onMoveComponent,
  onToggleInteractive,
  onAddWire,
  onDropNewComponent,
}: SchematicCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [view, setView] = useState({ x: 40, y: 20, scale: 1 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [panning, setPanning] = useState<{ startX: number; startY: number; vx: number; vy: number } | null>(
    null,
  );
  const [dragging, setDragging] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const [wireStart, setWireStart] = useState<WirePoint | null>(null);
  const [cursorWorld, setCursorWorld] = useState<WirePoint>({ x: 0, y: 0 });
  const [hoverInfo, setHoverInfo] = useState<{ text: string; x: number; y: number } | null>(null);
  const [animPhase, setAnimPhase] = useState(0);

  // Hoạt ảnh hạt dòng điện cho chế độ Analog (tự tạm dừng khi ẩn tab)
  useEffect(() => {
    if (doc.mode !== 'analog' || !isRunning) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setAnimPhase((p) => (p + dt * 40) % 10000);
      raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    if (!document.hidden) {
      raf = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [doc.mode, isRunning]);

  // Theo dõi phím Space để Pan và Esc để hủy vẽ dây
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) {
        setSpacePressed(true);
      } else if (e.key === 'Escape') {
        setWireStart(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const clientToWorld = (clientX: number, clientY: number): WirePoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x) / view.scale,
      y: (clientY - rect.top - view.y) / view.scale,
    };
  };

  // Tìm các chấm nối T-Junction trên dây
  const junctions = useMemo(() => {
    const counts = new Map<string, { x: number; y: number; n: number }>();
    const addPt = (x: number, y: number) => {
      const k = `${x},${y}`;
      const cur = counts.get(k);
      if (cur) cur.n++;
      else counts.set(k, { x, y, n: 1 });
    };
    for (const w of doc.wires) {
      if (w.points.length >= 2) {
        addPt(w.points[0].x, w.points[0].y);
        addPt(w.points[w.points.length - 1].x, w.points[w.points.length - 1].y);
      }
    }
    // Kiểm tra điểm đầu/cuối nằm giữa một đoạn dây khác (T-junction)
    for (const wA of doc.wires) {
      if (wA.points.length < 2) continue;
      const ends = [wA.points[0], wA.points[wA.points.length - 1]];
      for (const ep of ends) {
        for (const wB of doc.wires) {
          if (wA.id === wB.id) continue;
          for (let i = 0; i < wB.points.length - 1; i++) {
            if (pointOnOrthogonalSegment(ep, wB.points[i], wB.points[i + 1])) {
              addPt(ep.x, ep.y);
            }
          }
        }
      }
    }
    return Array.from(counts.values()).filter((p) => p.n >= 3);
  }, [doc.wires]);

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setView((v) => {
      const nextScale = Math.max(0.45, Math.min(2.4, v.scale * factor));
      const ratio = nextScale / v.scale;
      return {
        scale: nextScale,
        x: mx - (mx - v.x) * ratio,
        y: my - (my - v.y) * ratio,
      };
    });
  };

  const handlePointerDownSvg = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      e.preventDefault();
      setPanning({ startX: e.clientX, startY: e.clientY, vx: view.x, vy: view.y });
      return;
    }
    if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
      if (wireStart) {
        setWireStart(null);
      } else {
        onSelectComponent(null);
        onSelectWire(null);
      }
    }
  };

  const handlePointerMoveSvg = (e: React.PointerEvent<SVGSVGElement>) => {
    const world = clientToWorld(e.clientX, e.clientY);
    const snapped = { x: snap(world.x), y: snap(world.y) };
    setCursorWorld(snapped);

    if (panning) {
      setView((v) => ({
        ...v,
        x: panning.vx + (e.clientX - panning.startX),
        y: panning.vy + (e.clientY - panning.startY),
      }));
      return;
    }

    if (dragging) {
      const nx = snap(world.x - dragging.offsetX);
      const ny = snap(world.y - dragging.offsetY);
      if (!dragging.moved) {
        setDragging({ ...dragging, moved: true });
      }
      onMoveComponent(dragging.id, nx, ny);
    }
  };

  const handlePointerUpSvg = () => {
    setPanning(null);
    setDragging(null);
  };

  const handlePinClick = (e: React.MouseEvent, worldPos: WirePoint) => {
    e.stopPropagation();
    const pt = { x: snap(worldPos.x), y: snap(worldPos.y) };
    if (!wireStart) {
      setWireStart(pt);
    } else {
      if (wireStart.x !== pt.x || wireStart.y !== pt.y) {
        onAddWire(buildOrthogonalPath(wireStart, pt));
      }
      setWireStart(null);
    }
  };

  const handleWireClick = (e: React.MouseEvent, wire: CircuitWire) => {
    e.stopPropagation();
    const world = clientToWorld(e.clientX, e.clientY);
    const snapped = { x: snap(world.x), y: snap(world.y) };
    if (wireStart) {
      if (wireStart.x !== snapped.x || wireStart.y !== snapped.y) {
        onAddWire(buildOrthogonalPath(wireStart, snapped));
      }
      setWireStart(null);
    } else {
      onSelectComponent(null);
      onSelectWire(wire.id);
    }
  };

  const handleDragOver = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/ktit-circuit-comp') as CircuitComponent['type'];
    if (!type) return;
    const world = clientToWorld(e.clientX, e.clientY);
    onDropNewComponent(type, snap(world.x), snap(world.y));
  };

  const renderSymbol = (c: CircuitComponent) => {
    const reading = analogResult?.readings[c.id];
    const segVal = digitalResult?.sevenSegValues[c.id];

    switch (c.type) {
      case 'dc_source':
        return (
          <g>
            <line x1={0} y1={-40} x2={0} y2={-18} stroke="currentColor" strokeWidth={2} />
            <line x1={0} y1={18} x2={0} y2={40} stroke="currentColor" strokeWidth={2} />
            <circle cx={0} cy={0} r={18} className="fill-white dark:fill-slate-900" stroke="currentColor" strokeWidth={2} />
            <line x1={-6} y1={-6} x2={6} y2={-6} stroke="#EF4444" strokeWidth={2} />
            <line x1={0} y1={-12} x2={0} y2={0} stroke="#EF4444" strokeWidth={2} />
            <line x1={-6} y1={9} x2={6} y2={9} stroke="#3B82F6" strokeWidth={2} />
          </g>
        );
      case 'ground':
        return (
          <g>
            <line x1={0} y1={-20} x2={0} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={-14} y1={0} x2={14} y2={0} stroke="currentColor" strokeWidth={2.5} />
            <line x1={-9} y1={6} x2={9} y2={6} stroke="currentColor" strokeWidth={2} />
            <line x1={-4} y1={12} x2={4} y2={12} stroke="currentColor" strokeWidth={2} />
          </g>
        );
      case 'resistor':
        return (
          <g>
            <line x1={-40} y1={0} x2={-22} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={22} y1={0} x2={40} y2={0} stroke="currentColor" strokeWidth={2} />
            <rect
              x={-22}
              y={-9}
              width={44}
              height={18}
              rx={3}
              className="fill-amber-50 dark:fill-slate-900"
              stroke="currentColor"
              strokeWidth={2}
            />
            <path
              d="M -16 0 L -11 -5 L -5 5 L 1 -5 L 7 5 L 13 -5 L 16 0"
              fill="none"
              stroke="#F59E0B"
              strokeWidth={1.8}
            />
          </g>
        );
      case 'capacitor':
        return (
          <g>
            <line x1={-40} y1={0} x2={-5} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={5} y1={0} x2={40} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={-5} y1={-15} x2={-5} y2={15} stroke="#3B82F6" strokeWidth={3} />
            <line x1={5} y1={-15} x2={5} y2={15} stroke="#3B82F6" strokeWidth={3} />
          </g>
        );
      case 'switch':
        return (
          <g className="cursor-pointer">
            <line x1={-40} y1={0} x2={-16} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={16} y1={0} x2={40} y2={0} stroke="currentColor" strokeWidth={2} />
            <circle cx={-16} cy={0} r={3.5} fill="currentColor" />
            <circle cx={16} cy={0} r={3.5} fill="currentColor" />
            <line
              x1={-16}
              y1={0}
              x2={14}
              y2={c.state ? 0 : -16}
              stroke={c.state ? '#10B981' : '#EF4444'}
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>
        );
      case 'led': {
        const bright = reading?.ledBrightness ?? 0;
        const burned = reading?.ledBurned ?? false;
        const glowColor = burned ? '#EF4444' : '#22C55E';
        return (
          <g>
            <line x1={-40} y1={0} x2={-12} y2={0} stroke="currentColor" strokeWidth={2} />
            <line x1={12} y1={0} x2={40} y2={0} stroke="currentColor" strokeWidth={2} />
            {bright > 0.05 && (
              <circle
                cx={0}
                cy={0}
                r={22}
                fill={glowColor}
                opacity={Math.min(0.45, bright * 0.45)}
              />
            )}
            <polygon
              points="-12,-11 -12,11 10,0"
              fill={bright > 0.05 ? glowColor : 'none'}
              stroke="currentColor"
              strokeWidth={2}
            />
            <line x1={10} y1={-11} x2={10} y2={11} stroke="currentColor" strokeWidth={2.5} />
            {burned && (
              <text x={0} y={-16} textAnchor="middle" fill="#EF4444" fontSize={10} fontWeight="bold">
                QUÁ DÒNG!
              </text>
            )}
          </g>
        );
      }
      case 'voltage_probe':
      case 'logic_probe':
        return (
          <g>
            <line x1={0} y1={20} x2={0} y2={6} stroke={c.probeColor ?? '#F59E0B'} strokeWidth={2.5} />
            <circle
              cx={0}
              cy={-4}
              r={12}
              fill={c.probeColor ?? '#F59E0B'}
              fillOpacity={0.2}
              stroke={c.probeColor ?? '#F59E0B'}
              strokeWidth={2}
            />
            <text
              x={0}
              y={0}
              textAnchor="middle"
              fill={c.probeColor ?? '#F59E0B'}
              fontSize={10}
              fontWeight="bold"
            >
              {c.type === 'voltage_probe' ? 'V' : 'L'}
            </text>
          </g>
        );
      case 'logic_input': {
        const high = Boolean(c.state);
        return (
          <g className="cursor-pointer">
            <line x1={18} y1={0} x2={40} y2={0} stroke={high ? '#10B981' : '#64748B'} strokeWidth={2.5} />
            <rect
              x={-22}
              y={-16}
              width={40}
              height={32}
              rx={8}
              fill={high ? '#10B981' : '#1E293B'}
              stroke={high ? '#059669' : '#475569'}
              strokeWidth={2}
            />
            <text x={-2} y={5} textAnchor="middle" fill="#FFFFFF" fontSize={14} fontWeight="bold">
              {high ? '1' : '0'}
            </text>
          </g>
        );
      }
      case 'clock': {
        const lvl = digitalResult?.pinLevels[`${c.id}:out`] ?? 0;
        return (
          <g>
            <line x1={20} y1={0} x2={40} y2={0} stroke={logicToColor(lvl)} strokeWidth={2.5} />
            <rect
              x={-22}
              y={-16}
              width={42}
              height={32}
              rx={8}
              className="fill-indigo-50 dark:fill-slate-900"
              stroke={lvl === 1 ? '#10B981' : '#6366F1'}
              strokeWidth={2}
            />
            <path
              d="M -14 5 L -14 -5 L -5 -5 L -5 5 L 4 5 L 4 -5 L 12 -5"
              fill="none"
              stroke={lvl === 1 ? '#10B981' : '#6366F1'}
              strokeWidth={2}
            />
          </g>
        );
      }
      case 'logic_led': {
        const lvl = digitalResult?.pinLevels[`${c.id}:in`] ?? 'X';
        const on = lvl === 1;
        return (
          <g>
            <line x1={-40} y1={0} x2={-16} y2={0} stroke={logicToColor(lvl)} strokeWidth={2.5} />
            {on && <circle cx={0} cy={0} r={22} fill="#10B981" opacity={0.35} />}
            <circle
              cx={0}
              cy={0}
              r={15}
              fill={on ? '#10B981' : '#1E293B'}
              stroke={on ? '#34D399' : '#475569'}
              strokeWidth={2}
            />
            <text x={0} y={4} textAnchor="middle" fill="#FFFFFF" fontSize={11} fontWeight="bold">
              {lvl === 'X' ? 'X' : lvl}
            </text>
          </g>
        );
      }
      case 'seven_seg': {
        const segs =
          segVal !== null && segVal !== undefined && SEVEN_SEG_MAP[segVal]
            ? SEVEN_SEG_MAP[segVal]
            : [0, 0, 0, 0, 0, 0, 0];
        const onCol = '#EF4444';
        const offCol = '#1E293B';
        return (
          <g>
            {/* 4 input leads */}
            {[-40, -20, 0, 20].map((dy) => (
              <line key={dy} x1={-40} y1={dy} x2={-24} y2={dy} stroke="currentColor" strokeWidth={2} />
            ))}
            <rect
              x={-24}
              y={-52}
              width={56}
              height={88}
              rx={8}
              fill="#090E1A"
              stroke="#334155"
              strokeWidth={2}
            />
            {/* Segments a..g */}
            <rect x={-10} y={-40} width={28} height={5} rx={2} fill={segs[0] ? onCol : offCol} />
            <rect x={16} y={-35} width={5} height={24} rx={2} fill={segs[1] ? onCol : offCol} />
            <rect x={16} y={-7} width={5} height={24} rx={2} fill={segs[2] ? onCol : offCol} />
            <rect x={-10} y={17} width={28} height={5} rx={2} fill={segs[3] ? onCol : offCol} />
            <rect x={-13} y={-7} width={5} height={24} rx={2} fill={segs[4] ? onCol : offCol} />
            <rect x={-13} y={-35} width={5} height={24} rx={2} fill={segs[5] ? onCol : offCol} />
            <rect x={-10} y={-11} width={28} height={5} rx={2} fill={segs[6] ? onCol : offCol} />
          </g>
        );
      }
      default: {
        // Gates, SR Latch, D Flip-Flop
        const pins = getComponentPins(c.type);
        const h = c.type === 'd_ff' ? 68 : 52;
        const w = 52;
        const shortName = c.type
          .replace('gate_', '')
          .replace('sr_latch', 'SR')
          .replace('d_ff', 'DFF')
          .toUpperCase();
        return (
          <g>
            {pins.map((p) => (
              <line
                key={p.id}
                x1={p.dx}
                y1={p.dy}
                x2={p.dx === 0 ? 0 : p.dx > 0 ? w / 2 : -w / 2}
                y2={p.dy === 40 ? h / 2 : p.dy}
                stroke="currentColor"
                strokeWidth={2}
              />
            ))}
            <rect
              x={-w / 2}
              y={-h / 2}
              width={w}
              height={h}
              rx={8}
              className="fill-white dark:fill-slate-900"
              stroke="currentColor"
              strokeWidth={2}
            />
            <text
              x={0}
              y={4}
              textAnchor="middle"
              className="fill-slate-800 dark:fill-slate-100"
              fontSize={11}
              fontWeight="bold"
            >
              {shortName}
            </text>
            {c.type === 'd_ff' && (
              <>
                <text x={-18} y={-16} fontSize={8} className="fill-slate-400">D</text>
                <text x={-18} y={22} fontSize={8} className="fill-slate-400">CLK</text>
                <text x={11} y={-16} fontSize={8} className="fill-slate-400">Q</text>
                <text x={10} y={22} fontSize={8} className="fill-slate-400">Q̄</text>
                <text x={-7} y={29} fontSize={7} className="fill-slate-400">CLR</text>
              </>
            )}
          </g>
        );
      }
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-50 select-none dark:bg-[#0B1120]">
      <svg
        ref={svgRef}
        className={`h-full w-full ${
          panning || spacePressed ? 'cursor-grab active:cursor-grabbing' : wireStart ? 'cursor-crosshair' : 'cursor-default'
        }`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDownSvg}
        onPointerMove={handlePointerMoveSvg}
        onPointerUp={handlePointerUpSvg}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <defs>
          <pattern
            id="circuit-grid"
            width={GRID * view.scale}
            height={GRID * view.scale}
            patternUnits="userSpaceOnUse"
            x={view.x % (GRID * view.scale)}
            y={view.y % (GRID * view.scale)}
          >
            <circle
              cx={1}
              cy={1}
              r={1.1}
              className="fill-slate-300 dark:fill-slate-800"
            />
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill="url(#circuit-grid)" data-bg="true" />

        <g transform={`translate(${view.x}, ${view.y}) scale(${view.scale})`}>
          {/* 1. Wires */}
          {doc.wires.map((w) => {
            const isSel = w.id === selectedWireId;
            const pathD = pointsToSvgPath(w.points);
            const wireV = analogResult?.wireVoltages[w.id];
            const wireI = analogResult?.wireCurrents[w.id] ?? 0;
            const wireLogic = digitalResult?.wireLevels[w.id];
            const strokeColor =
              doc.mode === 'analog' ? voltageToColor(wireV) : logicToColor(wireLogic);
            const isFloatingDigital = doc.mode === 'digital' && wireLogic === 'X';

            // Tốc độ hạt dòng điện tỷ lệ với |I|
            const absI = Math.abs(wireI);
            const showParticles = doc.mode === 'analog' && isRunning && absI > 1e-6;
            const speed = Math.min(4.5, Math.max(0.4, Math.log10(absI * 1e5 + 1) * 1.4));
            const dashOffset = (wireI >= 0 ? -1 : 1) * animPhase * speed;

            return (
              <g key={w.id}>
                {/* Hit area dày giúp bấm chọn dây dễ */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="cursor-pointer"
                  onClick={(e) => handleWireClick(e, w)}
                  onMouseEnter={(e) => {
                    const text =
                      doc.mode === 'analog'
                        ? `V = ${(wireV ?? 0).toFixed(2)}V | I ≈ ${(wireI * 1000).toFixed(2)}mA`
                        : `Mức Logic: ${wireLogic ?? 'X'}`;
                    setHoverInfo({ text, x: e.clientX, y: e.clientY });
                  }}
                  onMouseLeave={() => setHoverInfo(null)}
                />
                {/* Dây nền */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isSel ? '#6366F1' : strokeColor}
                  strokeWidth={isSel ? 4.5 : 3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={isFloatingDigital ? '6 5' : undefined}
                />
                {/* Hạt dòng điện chạy dọc dây (Analog) */}
                {showParticles && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FEF08A"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray="2 16"
                    strokeDashoffset={dashOffset}
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {/* 2. Junction Dots */}
          {junctions.map((j, idx) => (
            <circle
              key={idx}
              cx={j.x}
              cy={j.y}
              r={4.5}
              className="fill-slate-800 dark:fill-slate-200"
              pointerEvents="none"
            />
          ))}

          {/* 3. Preview wire while drawing */}
          {wireStart && (
            <path
              d={pointsToSvgPath(buildOrthogonalPath(wireStart, cursorWorld))}
              fill="none"
              stroke="#6366F1"
              strokeWidth={2.5}
              strokeDasharray="5 5"
              pointerEvents="none"
            />
          )}

          {/* 4. Components */}
          {doc.components.map((c) => {
            const isSel = c.id === selectedComponentId;
            const pins = getComponentPins(c.type);
            const valText = formatShortVal(c);
            const reading = analogResult?.readings[c.id];
            const probeV = analogResult?.probeValues[c.id];

            return (
              <g
                key={c.id}
                transform={`translate(${c.x}, ${c.y})`}
                className="text-slate-800 dark:text-slate-100"
              >
                {/* Selection highlight */}
                {isSel && (
                  <rect
                    x={-44}
                    y={-44}
                    width={88}
                    height={88}
                    rx={12}
                    fill="rgba(99, 102, 241, 0.08)"
                    stroke="#6366F1"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                )}

                {/* Draggable symbol body */}
                <g
                  transform={`rotate(${c.rotation})`}
                  className="cursor-move"
                  onPointerDown={(e) => {
                    if (e.button !== 0 || spacePressed) return;
                    e.stopPropagation();
                    onSelectWire(null);
                    onSelectComponent(c.id);
                    const world = clientToWorld(e.clientX, e.clientY);
                    onMoveComponentStart();
                    setDragging({
                      id: c.id,
                      offsetX: world.x - c.x,
                      offsetY: world.y - c.y,
                      moved: false,
                    });
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if ((c.type === 'switch' || c.type === 'logic_input') && !dragging?.moved) {
                      onToggleInteractive(c.id);
                    }
                  }}
                  onMouseEnter={(e) => {
                    let text = `${c.label}${valText ? ` (${valText})` : ''}`;
                    if (reading) {
                      text += ` — V=${reading.voltageDrop.toFixed(2)}V, I=${(reading.current * 1000).toFixed(2)}mA`;
                    } else if (probeV !== undefined) {
                      text += ` — ${probeV.toFixed(3)}V`;
                    }
                    setHoverInfo({ text, x: e.clientX, y: e.clientY });
                  }}
                  onMouseLeave={() => setHoverInfo(null)}
                >
                  {renderSymbol(c)}
                </g>

                {/* Label & value (always upright) */}
                <text
                  x={0}
                  y={c.type === 'seven_seg' ? -58 : -32}
                  textAnchor="middle"
                  className="fill-slate-700 text-[11px] font-bold dark:fill-slate-200"
                  pointerEvents="none"
                >
                  {c.label}
                  {valText ? ` · ${valText}` : ''}
                </text>

                {/* Live badge on Voltage Probe */}
                {c.type === 'voltage_probe' && probeV !== undefined && (
                  <text
                    x={0}
                    y={-20}
                    textAnchor="middle"
                    fill={c.probeColor ?? '#F59E0B'}
                    fontSize={10}
                    fontWeight="bold"
                    className="font-mono"
                    pointerEvents="none"
                  >
                    {probeV.toFixed(2)}V
                  </text>
                )}

                {/* Interactive Pins */}
                {pins.map((pin) => {
                  const wp = getPinWorldPos(c, pin);
                  const rx = wp.x - c.x;
                  const ry = wp.y - c.y;
                  return (
                    <g key={pin.id} transform={`translate(${rx}, ${ry})`}>
                      <circle
                        r={9}
                        fill="transparent"
                        className="cursor-crosshair"
                        onClick={(e) => handlePinClick(e, wp)}
                      />
                      <circle
                        r={4}
                        className="fill-white stroke-indigo-500 transition hover:fill-indigo-500 dark:fill-slate-900"
                        strokeWidth={2}
                        pointerEvents="none"
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Floating Wire Mode Hint */}
      {wireStart && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-3.5 py-1 text-xs font-semibold text-white shadow-lg">
          Đang nối dây — Bấm vào chân linh kiện hoặc dây khác để kết nối (Esc để hủy)
        </div>
      )}

      {/* Zoom Controls Badge */}
      <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/90 px-2 py-1 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
        <button
          type="button"
          onClick={() => setView((v) => ({ ...v, scale: Math.max(0.45, v.scale * 0.85) }))}
          className="px-1.5 hover:text-indigo-600"
        >
          −
        </button>
        <span className="min-w-[42px] text-center font-mono">{Math.round(view.scale * 100)}%</span>
        <button
          type="button"
          onClick={() => setView((v) => ({ ...v, scale: Math.min(2.4, v.scale * 1.15) }))}
          className="px-1.5 hover:text-indigo-600"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setView({ x: 40, y: 20, scale: 1 })}
          className="ml-1 border-l border-slate-200 pl-2 text-[11px] hover:text-indigo-600 dark:border-slate-700"
        >
          Reset
        </button>
      </div>

      {/* Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none fixed z-50 rounded-lg bg-slate-900/95 px-2.5 py-1 font-mono text-[11px] font-medium text-white shadow-lg"
          style={{ left: hoverInfo.x + 14, top: hoverInfo.y + 14 }}
        >
          {hoverInfo.text}
        </div>
      )}
    </div>
  );
}
