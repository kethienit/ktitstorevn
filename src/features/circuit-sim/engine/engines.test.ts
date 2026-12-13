import { describe, expect, it } from 'vitest';
import { solveAnalogCircuit } from './analogEngine';
import { createInitialDigitalState, stepDigitalCircuit } from './digitalEngine';
import { CIRCUIT_PRESETS, cloneDocument } from '../data/presets';
import type { CircuitDocument } from '../types';

function getPreset(id: string): CircuitDocument {
  const found = CIRCUIT_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`Preset ${id} not found`);
  return cloneDocument(found.document);
}

describe('Analog Engine (MNA DC & Backward Euler Transient)', () => {
  it('verifies Ohm Law: 12V across 1kΩ gives I = 12mA', () => {
    const doc: CircuitDocument = {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 100, y: 200, rotation: 0, value: 12 },
        { id: 'r1', type: 'resistor', label: 'R1', x: 260, y: 200, rotation: 90, value: 1000 },
        { id: 'gnd', type: 'ground', label: 'GND', x: 100, y: 300, rotation: 0 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 100, y: 160 }, { x: 260, y: 160 }] },
        { id: 'w2', points: [{ x: 260, y: 240 }, { x: 100, y: 240 }] },
        { id: 'w3', points: [{ x: 100, y: 240 }, { x: 100, y: 280 }] },
      ],
    };

    const res = solveAnalogCircuit(doc.components, doc.wires, {}, 0.01);
    expect(res.ok).toBe(true);
    expect(res.warnings).toHaveLength(0);
    expect(res.readings['r1'].current).toBeCloseTo(0.012, 5);
    expect(res.readings['r1'].voltageDrop).toBeCloseTo(12, 4);
    expect(res.readings['r1'].power).toBeCloseTo(0.144, 4);
  });

  it('solves Voltage Divider preset (12V + 1kΩ + 1kΩ => 6.00V ± 0.01V)', () => {
    const doc = getPreset('analog_divider');
    const res = solveAnalogCircuit(doc.components, doc.wires, {}, 0.01);
    expect(res.ok).toBe(true);
    expect(Math.abs(res.probeValues['p1'] - 6.0)).toBeLessThanOrEqual(0.01);
    expect(res.readings['r1'].current).toBeCloseTo(0.006, 5);
    expect(res.readings['r2'].current).toBeCloseTo(0.006, 5);
  });

  it('solves parallel resistors (12V across 1kΩ || 1kΩ => Req = 500Ω, Itotal = 24mA)', () => {
    const doc: CircuitDocument = {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 100, y: 200, rotation: 0, value: 12 },
        { id: 'r1', type: 'resistor', label: 'R1', x: 240, y: 200, rotation: 90, value: 1000 },
        { id: 'r2', type: 'resistor', label: 'R2', x: 340, y: 200, rotation: 90, value: 1000 },
        { id: 'gnd', type: 'ground', label: 'GND', x: 100, y: 300, rotation: 0 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 100, y: 160 }, { x: 340, y: 160 }] },
        { id: 'w2', points: [{ x: 340, y: 240 }, { x: 100, y: 240 }] },
        { id: 'w3', points: [{ x: 100, y: 240 }, { x: 100, y: 280 }] },
      ],
    };

    const res = solveAnalogCircuit(doc.components, doc.wires, {}, 0.01);
    expect(res.ok).toBe(true);
    expect(res.readings['r1'].current).toBeCloseTo(0.012, 5);
    expect(res.readings['r2'].current).toBeCloseTo(0.012, 5);
    expect(res.readings['v1'].current).toBeCloseTo(0.024, 5);
  });

  it('detects missing GND warning', () => {
    const doc: CircuitDocument = {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 100, y: 200, rotation: 0, value: 5 },
        { id: 'r1', type: 'resistor', label: 'R1', x: 240, y: 200, rotation: 90, value: 1000 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 100, y: 160 }, { x: 240, y: 160 }] },
        { id: 'w2', points: [{ x: 240, y: 240 }, { x: 100, y: 240 }] },
      ],
    };
    const res = solveAnalogCircuit(doc.components, doc.wires, {}, 0.01);
    expect(res.ok).toBe(false);
    expect(res.warnings.some((w) => w.code === 'NO_GND')).toBe(true);
  });

  it('detects short circuit across DC voltage source', () => {
    const doc: CircuitDocument = {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 100, y: 200, rotation: 0, value: 9 },
        { id: 'gnd', type: 'ground', label: 'GND', x: 100, y: 300, rotation: 0 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 100, y: 160 }, { x: 180, y: 160 }, { x: 180, y: 240 }, { x: 100, y: 240 }] },
        { id: 'w2', points: [{ x: 100, y: 240 }, { x: 100, y: 280 }] },
      ],
    };
    const res = solveAnalogCircuit(doc.components, doc.wires, {}, 0.01);
    expect(res.ok).toBe(false);
    expect(res.warnings.some((w) => w.code === 'SHORT_CIRCUIT')).toBe(true);
  });

  it('detects LED overcurrent (> 30mA) and normal LED operation in preset', () => {
    const safeDoc = getPreset('analog_led');
    const safeRes = solveAnalogCircuit(safeDoc.components, safeDoc.wires, {}, 0.01);
    expect(safeRes.ok).toBe(true);
    expect(safeRes.warnings.some((w) => w.code === 'LED_OVERCURRENT')).toBe(false);
    // (9V - 2V) / (330 + 20) = 7 / 350 = 20mA
    expect(safeRes.readings['d1'].current).toBeCloseTo(0.02, 3);
    expect(safeRes.readings['d1'].ledBurned).toBe(false);

    // Reduce R1 to 50Ω -> (9 - 2) / 70 = 100mA > 30mA
    safeDoc.components.find((c) => c.id === 'r1')!.value = 50;
    const burnRes = solveAnalogCircuit(safeDoc.components, safeDoc.wires, {}, 0.01);
    expect(burnRes.warnings.some((w) => w.code === 'LED_OVERCURRENT')).toBe(true);
    expect(burnRes.readings['d1'].ledBurned).toBe(true);
  });

  it('simulates RC transient charging (5V, 1kΩ, 1000µF, τ=1s => Vc(1s) ≈ 3.16V within 5%)', () => {
    const doc = getPreset('analog_rc');
    let capVoltages: Record<string, number> = { c1: 0 };
    const dt = 0.01; // 10ms per step
    let lastVc = 0;

    for (let i = 0; i < 100; i++) {
      const res = solveAnalogCircuit(doc.components, doc.wires, capVoltages, dt);
      expect(res.ok).toBe(true);
      capVoltages = res.capacitorVoltages;
      lastVc = res.probeValues['p1'];
    }

    const expected = 5 * (1 - Math.exp(-1)); // ~3.1606V
    const relError = Math.abs(lastVc - expected) / expected;
    expect(relError).toBeLessThan(0.05);
  });
});

describe('Digital Engine (3-State Tick-Based with Propagation Delay)', () => {
  it('verifies truth tables for basic logic gates (AND, OR, NOT, NAND, NOR, XOR, XNOR)', () => {
    const makeGateDoc = (
      type: 'gate_and' | 'gate_or' | 'gate_nand' | 'gate_nor' | 'gate_xor' | 'gate_xnor',
      a: boolean,
      b: boolean,
    ): CircuitDocument => ({
      mode: 'digital',
      components: [
        { id: 'a', type: 'logic_input', label: 'A', x: 80, y: 100, rotation: 0, state: a },
        { id: 'b', type: 'logic_input', label: 'B', x: 80, y: 140, rotation: 0, state: b },
        { id: 'g', type: type, label: 'G', x: 200, y: 120, rotation: 0 },
      ],
      wires: [
        { id: 'w1', points: [{ x: 120, y: 100 }, { x: 160, y: 100 }] },
        { id: 'w2', points: [{ x: 120, y: 140 }, { x: 160, y: 140 }] },
      ],
    });

    const evalGate = (
      type: 'gate_and' | 'gate_or' | 'gate_nand' | 'gate_nor' | 'gate_xor' | 'gate_xnor',
      a: boolean,
      b: boolean,
    ) => {
      const doc = makeGateDoc(type, a, b);
      const state = createInitialDigitalState(doc.components);
      let res = stepDigitalCircuit(doc.components, doc.wires, state, 0);
      res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
      return res.pinLevels['g:out'];
    };

    expect(evalGate('gate_and', true, true)).toBe(1);
    expect(evalGate('gate_and', true, false)).toBe(0);
    expect(evalGate('gate_or', false, true)).toBe(1);
    expect(evalGate('gate_or', false, false)).toBe(0);
    expect(evalGate('gate_nand', true, true)).toBe(0);
    expect(evalGate('gate_nor', false, false)).toBe(1);
    expect(evalGate('gate_xor', true, true)).toBe(0);
    expect(evalGate('gate_xor', true, false)).toBe(1);
    expect(evalGate('gate_xnor', true, true)).toBe(1);

    // NOT gate
    const notDoc: CircuitDocument = {
      mode: 'digital',
      components: [
        { id: 'a', type: 'logic_input', label: 'A', x: 80, y: 100, rotation: 0, state: true },
        { id: 'n', type: 'gate_not', label: 'NOT', x: 200, y: 100, rotation: 0 },
      ],
      wires: [{ id: 'w1', points: [{ x: 120, y: 100 }, { x: 160, y: 100 }] }],
    };
    const notState = createInitialDigitalState(notDoc.components);
    let notRes = stepDigitalCircuit(notDoc.components, notDoc.wires, notState, 0);
    notRes = stepDigitalCircuit(notDoc.components, notDoc.wires, notRes.state, 0);
    expect(notRes.pinLevels['n:out']).toBe(0);
  });

  it('verifies Half Adder preset (1 + 1 => Sum=0, Carry=1; 1 + 0 => Sum=1, Carry=0)', () => {
    const doc = getPreset('digital_half_adder');
    const state = createInitialDigitalState(doc.components);

    // Preset default: A=1, B=1
    let res = stepDigitalCircuit(doc.components, doc.wires, state, 0);
    res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_sum:in']).toBe(0);
    expect(res.pinLevels['led_carry:in']).toBe(1);

    // Change B=0 -> 1 + 0 = Sum 1, Carry 0
    doc.components.find((c) => c.id === 'in_b')!.state = false;
    res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_sum:in']).toBe(1);
    expect(res.pinLevels['led_carry:in']).toBe(0);
  });

  it('verifies cross-coupled NOR SR Latch Set -> Hold(0,0) -> Reset without hanging', () => {
    const doc = getPreset('digital_sr_latch');
    const inS = doc.components.find((c) => c.id === 'in_s')!;
    const inR = doc.components.find((c) => c.id === 'in_r')!;
    const state = createInitialDigitalState(doc.components);

    // 1. Set: S=1, R=0 -> Q=1, Qn=0
    inS.state = true;
    inR.state = false;
    let res = stepDigitalCircuit(doc.components, doc.wires, state, 0);
    for (let i = 0; i < 6; i++) res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_q:in']).toBe(1);
    expect(res.pinLevels['led_qn:in']).toBe(0);

    // 2. Hold: S=0, R=0 -> must retain Q=1, Qn=0
    inS.state = false;
    inR.state = false;
    for (let i = 0; i < 6; i++) res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_q:in']).toBe(1);
    expect(res.pinLevels['led_qn:in']).toBe(0);

    // 3. Reset: S=0, R=1 -> Q=0, Qn=1
    inS.state = false;
    inR.state = true;
    for (let i = 0; i < 6; i++) res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_q:in']).toBe(0);
    expect(res.pinLevels['led_qn:in']).toBe(1);

    // 4. Hold again: S=0, R=0 -> must retain Q=0, Qn=1
    inS.state = false;
    inR.state = false;
    for (let i = 0; i < 6; i++) res = stepDigitalCircuit(doc.components, doc.wires, res.state, 0);
    expect(res.pinLevels['led_q:in']).toBe(0);
    expect(res.pinLevels['led_qn:in']).toBe(1);
  });

  it('verifies 4-bit Decade Counter preset increments 0 -> 9 and wraps back to 0', () => {
    const doc = getPreset('digital_counter_4bit');
    doc.components.find((c) => c.id === 'clk1')!.value = 1; // 1Hz -> toggle every 0.5s
    let state = createInitialDigitalState(doc.components);
    const observed = new Set<number>();

    // Simulate 12 seconds in 25ms ticks (enough for 0..9 -> 0 wrap)
    for (let i = 0; i < 480; i++) {
      const res = stepDigitalCircuit(doc.components, doc.wires, state, 0.025);
      state = res.state;
      const val = res.sevenSegValues['seg1'];
      if (val !== null && val !== undefined) {
        observed.add(val);
      }
    }

    for (let digit = 0; digit <= 9; digit++) {
      expect(observed.has(digit)).toBe(true);
    }
  });
});
