import { getComponentPins } from '../data/catalog';
import type {
  CircuitComponent,
  CircuitWire,
  DigitalInternalState,
  DigitalStepResult,
  LogicLevel,
} from '../types';
import { buildNetlist } from './unionFind';

function invert(v: LogicLevel): LogicLevel {
  if (v === 1) return 0;
  if (v === 0) return 1;
  return 'X';
}

function evalAnd(a: LogicLevel, b: LogicLevel): LogicLevel {
  if (a === 0 || b === 0) return 0;
  if (a === 1 && b === 1) return 1;
  return 'X';
}

function evalOr(a: LogicLevel, b: LogicLevel): LogicLevel {
  if (a === 1 || b === 1) return 1;
  if (a === 0 && b === 0) return 0;
  return 'X';
}

function evalXor(a: LogicLevel, b: LogicLevel): LogicLevel {
  if (a === 'X' || b === 'X') return 'X';
  return a !== b ? 1 : 0;
}

export function createInitialDigitalState(components: CircuitComponent[]): DigitalInternalState {
  const pinOutputs: Record<string, LogicLevel> = {};
  const mem: DigitalInternalState['mem'] = {};

  for (const c of components) {
    if (c.type === 'logic_input') {
      pinOutputs[`${c.id}:out`] = c.state ? 1 : 0;
    } else if (c.type === 'clock') {
      mem[c.id] = { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      pinOutputs[`${c.id}:out`] = 0;
    } else if (c.type === 'd_ff') {
      mem[c.id] = { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      pinOutputs[`${c.id}:q`] = 0;
      pinOutputs[`${c.id}:qn`] = 1;
    } else if (c.type === 'sr_latch') {
      mem[c.id] = { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      pinOutputs[`${c.id}:q`] = 0;
      pinOutputs[`${c.id}:qn`] = 1;
    }
  }
  return { pinOutputs, mem };
}

/**
 * Chạy 1 bước lan truyền có trễ 1 tick (Propagation Delay):
 * Đầu ra ở bước (t + 1) được tính hoàn toàn từ trạng thái dây ở bước (t),
 * đảm bảo an toàn 100% cho các vòng lặp phản hồi (SR Latch, Ring Oscillator, Counter).
 */
export function stepDigitalCircuit(
  components: CircuitComponent[],
  wires: CircuitWire[],
  prevState: DigitalInternalState,
  dtSec = 0.05,
): DigitalStepResult {
  const netlist = buildNetlist(components, wires, getComponentPins);

  // 1. Tập hợp các chân ngõ ra (drivers) hiện tại ở bước t để tính mức tín hiệu từng Net
  const netDrivers = new Map<string, LogicLevel[]>();

  for (const c of components) {
    for (const pin of getComponentPins(c.type)) {
      if (pin.direction !== 'out') continue;
      const key = `${c.id}:${pin.id}`;
      let level: LogicLevel;
      if (c.type === 'logic_input') {
        level = c.state ? 1 : 0;
      } else {
        level = prevState.pinOutputs[key] ?? 'X';
      }
      const net = netlist.pinToNet.get(key);
      if (!net) continue;
      const arr = netDrivers.get(net);
      if (arr) arr.push(level);
      else netDrivers.set(net, [level]);
    }
  }

  const netLevel = new Map<string, LogicLevel>();
  for (const [net, drivers] of netDrivers.entries()) {
    const known = drivers.filter((d) => d !== 'X');
    if (known.length === 0) {
      netLevel.set(net, 'X');
    } else if (known.every((d) => d === known[0])) {
      netLevel.set(net, known[0]);
    } else {
      // Xung đột 2 nguồn 0 và 1 trên cùng dây -> trạng thái X
      netLevel.set(net, 'X');
    }
  }

  const readPin = (compId: string, pinId: string): LogicLevel => {
    const net = netlist.pinToNet.get(`${compId}:${pinId}`);
    if (!net) return 'X';
    return netLevel.get(net) ?? 'X';
  };

  // 2. Tính đầu ra mới cho bước (t + 1)
  const nextOutputs: Record<string, LogicLevel> = {};
  const nextMem: DigitalInternalState['mem'] = {};
  const probeValues: Record<string, number> = {};
  const sevenSegValues: Record<string, number | null> = {};

  for (const c of components) {
    if (c.type === 'logic_input') {
      nextOutputs[`${c.id}:out`] = c.state ? 1 : 0;
    } else if (c.type === 'clock') {
      const freq = Math.max(0.2, Math.min(20, c.value ?? 1));
      const halfPeriod = 0.5 / freq;
      const cur = prevState.mem[c.id] ?? { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      let accum = cur.clockAccum + dtSec;
      let out: 0 | 1 = cur.clockOut;
      if (accum >= halfPeriod) {
        accum %= halfPeriod;
        out = out === 1 ? 0 : 1;
      }
      nextMem[c.id] = { ...cur, clockAccum: accum, clockOut: out };
      nextOutputs[`${c.id}:out`] = out;
    } else if (c.type === 'gate_and') {
      nextOutputs[`${c.id}:out`] = evalAnd(readPin(c.id, 'a'), readPin(c.id, 'b'));
    } else if (c.type === 'gate_or') {
      nextOutputs[`${c.id}:out`] = evalOr(readPin(c.id, 'a'), readPin(c.id, 'b'));
    } else if (c.type === 'gate_not') {
      nextOutputs[`${c.id}:out`] = invert(readPin(c.id, 'a'));
    } else if (c.type === 'gate_nand') {
      nextOutputs[`${c.id}:out`] = invert(evalAnd(readPin(c.id, 'a'), readPin(c.id, 'b')));
    } else if (c.type === 'gate_nor') {
      nextOutputs[`${c.id}:out`] = invert(evalOr(readPin(c.id, 'a'), readPin(c.id, 'b')));
    } else if (c.type === 'gate_xor') {
      nextOutputs[`${c.id}:out`] = evalXor(readPin(c.id, 'a'), readPin(c.id, 'b'));
    } else if (c.type === 'gate_xnor') {
      nextOutputs[`${c.id}:out`] = invert(evalXor(readPin(c.id, 'a'), readPin(c.id, 'b')));
    } else if (c.type === 'sr_latch') {
      const s = readPin(c.id, 's');
      const r = readPin(c.id, 'r');
      const cur = prevState.mem[c.id] ?? { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      let q = cur.q;
      let qn: LogicLevel = invert(q);
      if (s === 1 && r === 0) {
        q = 1;
        qn = 0;
      } else if (s === 0 && r === 1) {
        q = 0;
        qn = 1;
      } else if (s === 1 && r === 1) {
        q = 0;
        qn = 0;
      }
      nextMem[c.id] = { ...cur, q };
      nextOutputs[`${c.id}:q`] = q;
      nextOutputs[`${c.id}:qn`] = qn;
    } else if (c.type === 'd_ff') {
      const d = readPin(c.id, 'd');
      const clk = readPin(c.id, 'clk');
      const clr = readPin(c.id, 'clr');
      const cur = prevState.mem[c.id] ?? { q: 0, prevClk: 0, clockAccum: 0, clockOut: 0 };
      let q = cur.q;
      if (clr === 1) {
        q = 0;
      } else if (cur.prevClk === 0 && clk === 1) {
        // Kích cạnh lên (Rising Edge)
        q = d === 1 ? 1 : d === 0 ? 0 : 'X';
      }
      nextMem[c.id] = { ...cur, q, prevClk: clk };
      nextOutputs[`${c.id}:q`] = q;
      nextOutputs[`${c.id}:qn`] = invert(q);
    } else if (c.type === 'logic_probe') {
      const v = readPin(c.id, 'in');
      probeValues[c.id] = v === 1 ? 1 : v === 0 ? 0 : Number.NaN;
    } else if (c.type === 'seven_seg') {
      const b0 = readPin(c.id, 'd0');
      const b1 = readPin(c.id, 'd1');
      const b2 = readPin(c.id, 'd2');
      const b3 = readPin(c.id, 'd3');
      if (b0 === 'X' && b1 === 'X' && b2 === 'X' && b3 === 'X') {
        sevenSegValues[c.id] = null;
      } else {
        const val =
          (b0 === 1 ? 1 : 0) +
          (b1 === 1 ? 2 : 0) +
          (b2 === 1 ? 4 : 0) +
          (b3 === 1 ? 8 : 0);
        sevenSegValues[c.id] = val;
      }
    }
  }

  const pinLevels: Record<string, LogicLevel> = {};
  for (const [pinKey, net] of netlist.pinToNet.entries()) {
    pinLevels[pinKey] = netLevel.get(net) ?? 'X';
  }

  const wireLevels: Record<string, LogicLevel> = {};
  for (const [wireId, net] of netlist.wireToNet.entries()) {
    wireLevels[wireId] = netLevel.get(net) ?? 'X';
  }

  return {
    state: { pinOutputs: nextOutputs, mem: nextMem },
    pinLevels,
    wireLevels,
    probeValues,
    sevenSegValues,
  };
}
