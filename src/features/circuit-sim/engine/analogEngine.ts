import { getComponentPins } from '../data/catalog';
import type {
  AnalogComponentReading,
  AnalogSolveResult,
  CircuitComponent,
  CircuitWire,
  SimWarning,
} from '../types';
import { solveLinearSystem } from './linearSolver';
import { buildNetlist } from './unionFind';

const G_MIN = 1e-12;
const R_SWITCH_CLOSED = 0.01;
const R_SWITCH_OPEN = 1e9;
const LED_VF = 2.0;
const LED_RON = 20;
const LED_ROFF = 1e8;
const LED_MAX_CURRENT = 0.03; // 30 mA
const SHORT_CURRENT_THRESHOLD = 100; // 100 A

function stampConductance(A: number[][], a: number, b: number, g: number) {
  if (a >= 0) A[a][a] += g;
  if (b >= 0) A[b][b] += g;
  if (a >= 0 && b >= 0) {
    A[a][b] -= g;
    A[b][a] -= g;
  }
}

function stampCurrentSource(z: number[], fromNode: number, toNode: number, current: number) {
  // Dòng đi từ fromNode -> toNode (rời khỏi fromNode, đi vào toNode)
  if (fromNode >= 0) z[fromNode] -= current;
  if (toNode >= 0) z[toNode] += current;
}

/**
 * Bộ giải Mạch Tương Tự (Analog DC & Transient) theo phương pháp
 * Modified Nodal Analysis (MNA) + Backward Euler cho Tụ điện + Khử Gauss chọn trụ từng phần.
 */
export function solveAnalogCircuit(
  components: CircuitComponent[],
  wires: CircuitWire[],
  prevCapacitorVoltages: Record<string, number> = {},
  dt = 0.01,
): AnalogSolveResult {
  const emptyResult: AnalogSolveResult = {
    ok: true,
    warnings: [],
    pinVoltages: {},
    wireVoltages: {},
    wireCurrents: {},
    readings: {},
    probeValues: {},
    capacitorVoltages: { ...prevCapacitorVoltages },
  };

  if (components.length === 0) return emptyResult;

  const netlist = buildNetlist(components, wires, getComponentPins);
  const warnings: SimWarning[] = [];

  // Tìm tất cả các nút nối Đất (GND)
  const gndNets = new Set<string>();
  for (const c of components) {
    if (c.type === 'ground') {
      const net = netlist.pinToNet.get(`${c.id}:gnd`);
      if (net) gndNets.add(net);
    }
  }

  const dcSources = components.filter((c) => c.type === 'dc_source');
  if (gndNets.size === 0) {
    if (dcSources.length > 0) {
      warnings.push({
        code: 'NO_GND',
        message: 'Thiếu nối đất (GND) — hãy đặt ít nhất 1 linh kiện Đất (GND) vào mạch để làm mốc 0V.',
      });
    }
    return { ...emptyResult, ok: false, warnings };
  }

  // Đánh số các nút điện thế (0..N-1), bỏ qua nút GND (-1)
  const netToIdx = new Map<string, number>();
  let nodeCount = 0;
  for (const net of new Set([...netlist.pinToNet.values(), ...netlist.wireToNet.values()])) {
    if (gndNets.has(net)) {
      netToIdx.set(net, -1);
    } else {
      netToIdx.set(net, nodeCount++);
    }
  }

  const getNode = (compId: string, pinId: string): number => {
    const net = netlist.pinToNet.get(`${compId}:${pinId}`);
    if (!net) return -1;
    return netToIdx.get(net) ?? -1;
  };

  const leds = components.filter((c) => c.type === 'led');
  const ledConducting = new Map<string, boolean>(leds.map((l) => [l.id, true]));

  const size = nodeCount + dcSources.length;
  let solution: number[] | null = null;
  const safeDt = Math.max(1e-6, dt);

  // Vòng lặp tuyến tính từng đoạn cho trạng thái dẫn/ngắt của LED (tối đa 12 vòng)
  for (let iter = 0; iter < 12; iter++) {
    const A: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
    const z: number[] = new Array<number>(size).fill(0);

    // Điện trở rò G_min tránh ma trận suy biến với nút hở
    for (let i = 0; i < nodeCount; i++) {
      A[i][i] += G_MIN;
    }

    // Stamp từng linh kiện
    for (const c of components) {
      if (c.type === 'resistor') {
        const r = Math.max(1e-3, c.value ?? 1000);
        stampConductance(A, getNode(c.id, 'a'), getNode(c.id, 'b'), 1 / r);
      } else if (c.type === 'switch') {
        const r = c.state ? R_SWITCH_CLOSED : R_SWITCH_OPEN;
        stampConductance(A, getNode(c.id, 'a'), getNode(c.id, 'b'), 1 / r);
      } else if (c.type === 'capacitor') {
        const cap = Math.max(1e-12, c.value ?? 0.001);
        const gEq = cap / safeDt;
        const vPrev = prevCapacitorVoltages[c.id] ?? 0;
        const nA = getNode(c.id, 'a');
        const nB = getNode(c.id, 'b');
        stampConductance(A, nA, nB, gEq);
        // Nguồn dòng lịch sử Backward Euler: i_hist = G_eq * V_prev đi từ B -> A (bù dấu KCL: z[a] += I_hist, z[b] -= I_hist)
        stampCurrentSource(z, nB, nA, gEq * vPrev);
      } else if (c.type === 'led') {
        const nA = getNode(c.id, 'anode');
        const nK = getNode(c.id, 'cathode');
        if (ledConducting.get(c.id)) {
          const gOn = 1 / LED_RON;
          stampConductance(A, nA, nK, gOn);
          // KCL: I_led = G_on*(Va - Vk - Vf) -> chuyển hằng số sang vế phải: z[a] += G_on*Vf, z[k] -= G_on*Vf
          stampCurrentSource(z, nK, nA, gOn * LED_VF);
        } else {
          stampConductance(A, nA, nK, 1 / LED_ROFF);
        }
      }
    }

    // Stamp nguồn áp DC
    dcSources.forEach((src, k) => {
      const row = nodeCount + k;
      const nPos = getNode(src.id, 'pos');
      const nNeg = getNode(src.id, 'neg');
      if (nPos >= 0) {
        A[nPos][row] += 1;
        A[row][nPos] += 1;
      }
      if (nNeg >= 0) {
        A[nNeg][row] -= 1;
        A[row][nNeg] -= 1;
      }
      z[row] += src.value ?? 5;
    });

    solution = solveLinearSystem(A, z);
    if (!solution) {
      warnings.push({
        code: 'SHORT_CIRCUIT',
        message: 'Phát hiện ngắn mạch nguồn áp (Short Circuit)! Hãy kiểm tra lại dây nối nguồn DC.',
      });
      return { ...emptyResult, ok: false, warnings };
    }

    // Kiểm tra hội tụ trạng thái LED
    let changed = false;
    for (const led of leds) {
      const nA = getNode(led.id, 'anode');
      const nK = getNode(led.id, 'cathode');
      const vA = nA >= 0 ? solution[nA] : 0;
      const vK = nK >= 0 ? solution[nK] : 0;
      const vDiff = vA - vK;
      const wasOn = Boolean(ledConducting.get(led.id));
      const shouldBeOn = vDiff > LED_VF;
      if (wasOn !== shouldBeOn) {
        ledConducting.set(led.id, shouldBeOn);
        changed = true;
      }
    }
    if (!changed) break;
  }

  if (!solution) {
    return { ...emptyResult, ok: false, warnings };
  }

  const nodeV = (idx: number) => (idx >= 0 ? solution![idx] : 0);

  // Xuất điện thế chân linh kiện
  const pinVoltages: Record<string, number> = {};
  for (const [pinKey, net] of netlist.pinToNet.entries()) {
    pinVoltages[pinKey] = nodeV(netToIdx.get(net) ?? -1);
  }

  // Xuất điện thế dây dẫn
  const wireVoltages: Record<string, number> = {};
  for (const [wireId, net] of netlist.wireToNet.entries()) {
    wireVoltages[wireId] = nodeV(netToIdx.get(net) ?? -1);
  }

  // Tính dòng điện, điện áp rơi, công suất từng linh kiện
  const readings: Record<string, AnalogComponentReading> = {};
  const capacitorVoltages: Record<string, number> = {};
  const probeValues: Record<string, number> = {};
  const netMaxCurrent = new Map<string, number>();

  const trackNetCurrent = (compId: string, pinId: string, current: number) => {
    const net = netlist.pinToNet.get(`${compId}:${pinId}`);
    if (!net) return;
    const prev = netMaxCurrent.get(net) ?? 0;
    if (Math.abs(current) > Math.abs(prev)) {
      netMaxCurrent.set(net, current);
    }
  };

  dcSources.forEach((src, k) => {
    // Theo quy ước MNA, solution[nodeCount + k] là dòng đi VÀO cực dương -> dòng cấp ra mạch = -i
    const iOut = -solution![nodeCount + k];
    const vDrop = nodeV(getNode(src.id, 'pos')) - nodeV(getNode(src.id, 'neg'));
    readings[src.id] = {
      voltageDrop: vDrop,
      current: iOut,
      power: Math.abs(vDrop * iOut),
    };
    trackNetCurrent(src.id, 'pos', iOut);
    trackNetCurrent(src.id, 'neg', -iOut);

    if (Math.abs(iOut) > SHORT_CURRENT_THRESHOLD) {
      warnings.push({
        code: 'SHORT_CIRCUIT',
        message: `Ngắn mạch tại ${src.label} (dòng vượt ${SHORT_CURRENT_THRESHOLD}A)!`,
        componentId: src.id,
      });
    }
  });

  for (const c of components) {
    if (c.type === 'resistor') {
      const vDrop = nodeV(getNode(c.id, 'a')) - nodeV(getNode(c.id, 'b'));
      const r = Math.max(1e-3, c.value ?? 1000);
      const current = vDrop / r;
      readings[c.id] = { voltageDrop: vDrop, current, power: Math.abs(vDrop * current) };
      trackNetCurrent(c.id, 'a', current);
      trackNetCurrent(c.id, 'b', current);
    } else if (c.type === 'switch') {
      const vDrop = nodeV(getNode(c.id, 'a')) - nodeV(getNode(c.id, 'b'));
      const r = c.state ? R_SWITCH_CLOSED : R_SWITCH_OPEN;
      const current = vDrop / r;
      readings[c.id] = { voltageDrop: vDrop, current, power: Math.abs(vDrop * current) };
      trackNetCurrent(c.id, 'a', current);
      trackNetCurrent(c.id, 'b', current);
    } else if (c.type === 'capacitor') {
      const vDrop = nodeV(getNode(c.id, 'a')) - nodeV(getNode(c.id, 'b'));
      const cap = Math.max(1e-12, c.value ?? 0.001);
      const vPrev = prevCapacitorVoltages[c.id] ?? 0;
      const current = (cap * (vDrop - vPrev)) / safeDt;
      capacitorVoltages[c.id] = vDrop;
      readings[c.id] = { voltageDrop: vDrop, current, power: Math.abs(vDrop * current) };
      trackNetCurrent(c.id, 'a', current);
      trackNetCurrent(c.id, 'b', current);
    } else if (c.type === 'led') {
      const vDrop = nodeV(getNode(c.id, 'anode')) - nodeV(getNode(c.id, 'cathode'));
      const isOn = Boolean(ledConducting.get(c.id));
      const current = isOn ? Math.max(0, (vDrop - LED_VF) / LED_RON) : vDrop / LED_ROFF;
      const brightness = isOn ? Math.min(1, current / 0.02) : 0;
      const burned = current > LED_MAX_CURRENT;
      readings[c.id] = {
        voltageDrop: vDrop,
        current,
        power: Math.abs(vDrop * current),
        ledBrightness: brightness,
        ledBurned: burned,
      };
      trackNetCurrent(c.id, 'anode', current);
      trackNetCurrent(c.id, 'cathode', current);
      if (burned) {
        warnings.push({
          code: 'LED_OVERCURRENT',
          message: `Cảnh báo cháy ${c.label}: dòng qua LED đạt ${(current * 1000).toFixed(1)} mA (> 30mA)!`,
          componentId: c.id,
        });
      }
    } else if (c.type === 'voltage_probe') {
      const v = nodeV(getNode(c.id, 'in'));
      probeValues[c.id] = v;
      readings[c.id] = { voltageDrop: v, current: 0, power: 0 };
    }
  }

  // Gán dòng điện ước lượng lên từng dây dẫn cho hoạt ảnh hạt dòng điện
  const wireCurrents: Record<string, number> = {};
  for (const [wireId, net] of netlist.wireToNet.entries()) {
    wireCurrents[wireId] = netMaxCurrent.get(net) ?? 0;
  }

  return {
    ok: !warnings.some((w) => w.code === 'SHORT_CIRCUIT'),
    warnings,
    pinVoltages,
    wireVoltages,
    wireCurrents,
    readings,
    probeValues,
    capacitorVoltages,
  };
}
