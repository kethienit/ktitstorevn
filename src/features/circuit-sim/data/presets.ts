import type { CircuitDocument } from '../types';

export interface CircuitPreset {
  id: string;
  name: string;
  mode: 'analog' | 'digital';
  description: string;
  document: CircuitDocument;
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  // =========================================================
  // 1. Mạch phân áp cơ bản (12V + 2x1kΩ -> 6V)
  // =========================================================
  {
    id: 'analog_divider',
    name: 'Mạch phân áp cơ bản (12V → 6V)',
    mode: 'analog',
    description: 'Nguồn 12V qua hai điện trở 1kΩ nối tiếp, điện áp điểm giữa đạt đúng 6.00V.',
    document: {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 160, y: 220, rotation: 0, value: 12 },
        { id: 'r1', type: 'resistor', label: 'R1', x: 340, y: 160, rotation: 90, value: 1000 },
        { id: 'r2', type: 'resistor', label: 'R2', x: 340, y: 280, rotation: 90, value: 1000 },
        { id: 'gnd1', type: 'ground', label: 'GND', x: 160, y: 340, rotation: 0 },
        {
          id: 'p1',
          type: 'voltage_probe',
          label: 'Vout',
          x: 460,
          y: 200,
          rotation: 0,
          probeColor: '#F59E0B',
        },
      ],
      wires: [
        {
          id: 'w1',
          points: [
            { x: 160, y: 180 },
            { x: 160, y: 120 },
            { x: 340, y: 120 },
          ],
        },
        {
          id: 'w2',
          points: [
            { x: 340, y: 200 },
            { x: 340, y: 240 },
          ],
        },
        {
          id: 'w3',
          points: [
            { x: 340, y: 220 },
            { x: 460, y: 220 },
          ],
        },
        {
          id: 'w4',
          points: [
            { x: 340, y: 320 },
            { x: 160, y: 320 },
          ],
        },
        {
          id: 'w5',
          points: [
            { x: 160, y: 260 },
            { x: 160, y: 320 },
          ],
        },
      ],
    },
  },

  // =========================================================
  // 2. Mạch LED + Điện trở hạn dòng + Công tắc
  // =========================================================
  {
    id: 'analog_led',
    name: 'Mạch LED + Trở hạn dòng + Công tắc',
    mode: 'analog',
    description: 'Nguồn 9V qua công tắc SPST và điện trở 330Ω cấp dòng ~20mA an toàn cho LED.',
    document: {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 140, y: 220, rotation: 0, value: 9 },
        { id: 'sw1', type: 'switch', label: 'SW1', x: 260, y: 140, rotation: 0, state: true },
        { id: 'r1', type: 'resistor', label: 'R1', x: 400, y: 140, rotation: 0, value: 330 },
        { id: 'd1', type: 'led', label: 'LED1', x: 500, y: 220, rotation: 90 },
        { id: 'gnd1', type: 'ground', label: 'GND', x: 140, y: 340, rotation: 0 },
        {
          id: 'p1',
          type: 'voltage_probe',
          label: 'V_LED',
          x: 580,
          y: 160,
          rotation: 0,
          probeColor: '#10B981',
        },
      ],
      wires: [
        {
          id: 'w1',
          points: [
            { x: 140, y: 180 },
            { x: 140, y: 140 },
            { x: 220, y: 140 },
          ],
        },
        {
          id: 'w2',
          points: [
            { x: 300, y: 140 },
            { x: 360, y: 140 },
          ],
        },
        {
          id: 'w3',
          points: [
            { x: 440, y: 140 },
            { x: 500, y: 140 },
            { x: 500, y: 180 },
          ],
        },
        {
          id: 'w4',
          points: [
            { x: 500, y: 180 },
            { x: 580, y: 180 },
          ],
        },
        {
          id: 'w5',
          points: [
            { x: 500, y: 260 },
            { x: 500, y: 320 },
            { x: 140, y: 320 },
          ],
        },
        {
          id: 'w6',
          points: [
            { x: 140, y: 260 },
            { x: 140, y: 320 },
          ],
        },
      ],
    },
  },

  // =========================================================
  // 3. Mạch nạp/xả tụ điện RC (τ = 1s)
  // =========================================================
  {
    id: 'analog_rc',
    name: 'Mạch nạp/xả tụ điện RC (τ = 1s)',
    mode: 'analog',
    description:
      'Nguồn 5V nạp tụ 1000µF qua điện trở 1kΩ (τ = RC = 1s). Bấm Play và xem đường cong nạp trên Oscilloscope.',
    document: {
      mode: 'analog',
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', x: 140, y: 220, rotation: 0, value: 5 },
        { id: 'sw1', type: 'switch', label: 'SW1', x: 260, y: 140, rotation: 0, state: true },
        { id: 'r1', type: 'resistor', label: 'R1', x: 400, y: 140, rotation: 0, value: 1000 },
        { id: 'c1', type: 'capacitor', label: 'C1', x: 500, y: 220, rotation: 90, value: 0.001 },
        { id: 'gnd1', type: 'ground', label: 'GND', x: 140, y: 340, rotation: 0 },
        {
          id: 'p1',
          type: 'voltage_probe',
          label: 'Vc',
          x: 580,
          y: 140,
          rotation: 0,
          probeColor: '#F59E0B',
        },
        {
          id: 'p2',
          type: 'voltage_probe',
          label: 'Vin',
          x: 200,
          y: 80,
          rotation: 0,
          probeColor: '#3B82F6',
        },
      ],
      wires: [
        {
          id: 'w1',
          points: [
            { x: 140, y: 180 },
            { x: 140, y: 140 },
            { x: 220, y: 140 },
          ],
        },
        {
          id: 'w2',
          points: [
            { x: 300, y: 140 },
            { x: 360, y: 140 },
          ],
        },
        {
          id: 'w3',
          points: [
            { x: 440, y: 140 },
            { x: 500, y: 140 },
            { x: 500, y: 180 },
          ],
        },
        {
          id: 'w4',
          points: [
            { x: 500, y: 160 },
            { x: 580, y: 160 },
          ],
        },
        {
          id: 'w5',
          points: [
            { x: 200, y: 140 },
            { x: 200, y: 100 },
          ],
        },
        {
          id: 'w6',
          points: [
            { x: 500, y: 260 },
            { x: 500, y: 320 },
            { x: 140, y: 320 },
          ],
        },
        {
          id: 'w7',
          points: [
            { x: 140, y: 260 },
            { x: 140, y: 320 },
          ],
        },
      ],
    },
  },

  // =========================================================
  // 4. Bộ cộng bán phần (Half Adder)
  // =========================================================
  {
    id: 'digital_half_adder',
    name: 'Bộ cộng bán phần (Half Adder)',
    mode: 'digital',
    description: 'Cộng 2 bit A + B dùng cổng XOR (Sum) và AND (Carry). Bấm vào A/B để thử bảng chân trị.',
    document: {
      mode: 'digital',
      components: [
        { id: 'in_a', type: 'logic_input', label: 'A', x: 140, y: 160, rotation: 0, state: true },
        { id: 'in_b', type: 'logic_input', label: 'B', x: 140, y: 280, rotation: 0, state: true },
        { id: 'xor1', type: 'gate_xor', label: 'XOR', x: 360, y: 160, rotation: 0 },
        { id: 'and1', type: 'gate_and', label: 'AND', x: 360, y: 280, rotation: 0 },
        { id: 'led_sum', type: 'logic_led', label: 'Sum', x: 520, y: 160, rotation: 0 },
        { id: 'led_carry', type: 'logic_led', label: 'Carry', x: 520, y: 280, rotation: 0 },
        {
          id: 'p_sum',
          type: 'logic_probe',
          label: 'Sum',
          x: 440,
          y: 100,
          rotation: 0,
          probeColor: '#F59E0B',
        },
        {
          id: 'p_carry',
          type: 'logic_probe',
          label: 'Carry',
          x: 440,
          y: 220,
          rotation: 0,
          probeColor: '#3B82F6',
        },
      ],
      wires: [
        {
          id: 'w_a1',
          points: [
            { x: 180, y: 160 },
            { x: 240, y: 160 },
            { x: 240, y: 140 },
            { x: 320, y: 140 },
          ],
        },
        {
          id: 'w_a2',
          points: [
            { x: 240, y: 160 },
            { x: 240, y: 260 },
            { x: 320, y: 260 },
          ],
        },
        {
          id: 'w_b1',
          points: [
            { x: 180, y: 280 },
            { x: 260, y: 280 },
            { x: 260, y: 300 },
            { x: 320, y: 300 },
          ],
        },
        {
          id: 'w_b2',
          points: [
            { x: 260, y: 280 },
            { x: 260, y: 180 },
            { x: 320, y: 180 },
          ],
        },
        {
          id: 'w_sum',
          points: [
            { x: 400, y: 160 },
            { x: 480, y: 160 },
          ],
        },
        {
          id: 'w_carry',
          points: [
            { x: 400, y: 280 },
            { x: 480, y: 280 },
          ],
        },
        {
          id: 'w_psum',
          points: [
            { x: 440, y: 160 },
            { x: 440, y: 120 },
          ],
        },
        {
          id: 'w_pcarry',
          points: [
            { x: 440, y: 280 },
            { x: 440, y: 240 },
          ],
        },
      ],
    },
  },

  // =========================================================
  // 5. Mạch chốt nhớ SR Latch (2 cổng NOR nối chéo phản hồi)
  // =========================================================
  {
    id: 'digital_sr_latch',
    name: 'Mạch chốt nhớ SR Latch (2 cổng NOR)',
    mode: 'digital',
    description:
      'Hai cổng NOR mắc chéo phản hồi. Bật S=1 để chốt Q=1, hạ S=0 mạch vẫn giữ Q=1 cho đến khi bật R=1.',
    document: {
      mode: 'digital',
      components: [
        { id: 'in_r', type: 'logic_input', label: 'R', x: 120, y: 140, rotation: 0, state: false },
        { id: 'in_s', type: 'logic_input', label: 'S', x: 120, y: 320, rotation: 0, state: true },
        { id: 'nor_top', type: 'gate_nor', label: 'NOR 1', x: 320, y: 160, rotation: 0 },
        { id: 'nor_bot', type: 'gate_nor', label: 'NOR 2', x: 320, y: 300, rotation: 0 },
        { id: 'led_q', type: 'logic_led', label: 'Q', x: 520, y: 160, rotation: 0 },
        { id: 'led_qn', type: 'logic_led', label: 'Q̄', x: 520, y: 300, rotation: 0 },
        {
          id: 'p_q',
          type: 'logic_probe',
          label: 'Q',
          x: 440,
          y: 100,
          rotation: 0,
          probeColor: '#10B981',
        },
      ],
      wires: [
        {
          id: 'w_r',
          points: [
            { x: 160, y: 140 },
            { x: 280, y: 140 },
          ],
        },
        {
          id: 'w_s',
          points: [
            { x: 160, y: 320 },
            { x: 280, y: 320 },
          ],
        },
        {
          id: 'w_q',
          points: [
            { x: 360, y: 160 },
            { x: 480, y: 160 },
          ],
        },
        {
          id: 'w_qn',
          points: [
            { x: 360, y: 300 },
            { x: 480, y: 300 },
          ],
        },
        {
          id: 'w_fb_q',
          points: [
            { x: 400, y: 160 },
            { x: 400, y: 220 },
            { x: 240, y: 220 },
            { x: 240, y: 280 },
            { x: 280, y: 280 },
          ],
        },
        {
          id: 'w_fb_qn',
          points: [
            { x: 420, y: 300 },
            { x: 420, y: 240 },
            { x: 220, y: 240 },
            { x: 220, y: 180 },
            { x: 280, y: 180 },
          ],
        },
        {
          id: 'w_pq',
          points: [
            { x: 440, y: 160 },
            { x: 440, y: 120 },
          ],
        },
      ],
    },
  },

  // =========================================================
  // 6. Mạch đếm nhị phân 4-bit hiển thị LED 7 đoạn (0 -> 9)
  // =========================================================
  {
    id: 'digital_counter_4bit',
    name: 'Mạch đếm nhị phân 4-bit → LED 7 đoạn (0–9)',
    mode: 'digital',
    description:
      'Clock 1Hz kích chuỗi 4 D Flip-Flop nối LED 7 đoạn, tự reset tại 10 (Q3 & Q1) để đếm vòng lặp 0 → 9.',
    document: {
      mode: 'digital',
      components: [
        { id: 'clk1', type: 'clock', label: 'CLK', x: 80, y: 240, rotation: 0, value: 1.5 },
        { id: 'dff0', type: 'd_ff', label: 'FF0 (Q0)', x: 220, y: 220, rotation: 0 },
        { id: 'dff1', type: 'd_ff', label: 'FF1 (Q1)', x: 380, y: 220, rotation: 0 },
        { id: 'dff2', type: 'd_ff', label: 'FF2 (Q2)', x: 540, y: 220, rotation: 0 },
        { id: 'dff3', type: 'd_ff', label: 'FF3 (Q3)', x: 700, y: 220, rotation: 0 },
        { id: 'and_rst', type: 'gate_and', label: 'RST=10', x: 540, y: 360, rotation: 180 },
        { id: 'seg1', type: 'seven_seg', label: 'HEX', x: 880, y: 180, rotation: 0 },
        {
          id: 'p_clk',
          type: 'logic_probe',
          label: 'CLK',
          x: 140,
          y: 120,
          rotation: 0,
          probeColor: '#3B82F6',
        },
        {
          id: 'p_q0',
          type: 'logic_probe',
          label: 'Q0',
          x: 300,
          y: 100,
          rotation: 0,
          probeColor: '#F59E0B',
        },
      ],
      wires: [
        // Clock -> FF0.clk (180,240)
        {
          id: 'w_clk',
          points: [
            { x: 120, y: 240 },
            { x: 180, y: 240 },
          ],
        },
        // Probe CLK
        {
          id: 'w_pclk',
          points: [
            { x: 140, y: 240 },
            { x: 140, y: 140 },
          ],
        },
        // Toggle feedbacks: each FF.qn (x+40, 240) -> FF.d (x-40, 200) via bottom loop y=280
        {
          id: 'w_fb0',
          points: [
            { x: 260, y: 240 },
            { x: 280, y: 240 },
            { x: 280, y: 280 },
            { x: 160, y: 280 },
            { x: 160, y: 200 },
            { x: 180, y: 200 },
          ],
        },
        {
          id: 'w_fb1',
          points: [
            { x: 420, y: 240 },
            { x: 440, y: 240 },
            { x: 440, y: 280 },
            { x: 320, y: 280 },
            { x: 320, y: 200 },
            { x: 340, y: 200 },
          ],
        },
        {
          id: 'w_fb2',
          points: [
            { x: 580, y: 240 },
            { x: 600, y: 240 },
            { x: 600, y: 280 },
            { x: 480, y: 280 },
            { x: 480, y: 200 },
            { x: 500, y: 200 },
          ],
        },
        {
          id: 'w_fb3',
          points: [
            { x: 740, y: 240 },
            { x: 760, y: 240 },
            { x: 760, y: 280 },
            { x: 640, y: 280 },
            { x: 640, y: 200 },
            { x: 660, y: 200 },
          ],
        },
        // Ripple clocks: FF0.qn -> FF1.clk, FF1.qn -> FF2.clk, FF2.qn -> FF3.clk
        {
          id: 'w_rip01',
          points: [
            { x: 280, y: 240 },
            { x: 340, y: 240 },
          ],
        },
        {
          id: 'w_rip12',
          points: [
            { x: 440, y: 240 },
            { x: 500, y: 240 },
          ],
        },
        {
          id: 'w_rip23',
          points: [
            { x: 600, y: 240 },
            { x: 660, y: 240 },
          ],
        },
        // Q0..Q3 -> 7-segment D0(840,140), D1(840,160), D2(840,180), D3(840,200)
        {
          id: 'w_q0',
          points: [
            { x: 260, y: 200 },
            { x: 260, y: 140 },
            { x: 840, y: 140 },
          ],
        },
        {
          id: 'w_pq0',
          points: [
            { x: 300, y: 140 },
            { x: 300, y: 120 },
          ],
        },
        {
          id: 'w_q1',
          points: [
            { x: 420, y: 200 },
            { x: 420, y: 160 },
            { x: 840, y: 160 },
          ],
        },
        {
          id: 'w_q2',
          points: [
            { x: 580, y: 200 },
            { x: 580, y: 180 },
            { x: 840, y: 180 },
          ],
        },
        {
          id: 'w_q3',
          points: [
            { x: 740, y: 200 },
            { x: 840, y: 200 },
          ],
        },
        // Decade reset: Q1 & Q3 -> and_rst (rot=180: a=(580,380), b=(580,340), out=(500,360))
        {
          id: 'w_rst_q1',
          points: [
            { x: 460, y: 160 },
            { x: 460, y: 380 },
            { x: 580, y: 380 },
          ],
        },
        {
          id: 'w_rst_q3',
          points: [
            { x: 780, y: 200 },
            { x: 780, y: 340 },
            { x: 580, y: 340 },
          ],
        },
        // and_rst.out (500, 360) -> CLR bus at y=310 -> each FF.clr (x, 260)
        {
          id: 'w_clr_bus',
          points: [
            { x: 500, y: 360 },
            { x: 220, y: 360 },
            { x: 220, y: 260 },
          ],
        },
        {
          id: 'w_clr1',
          points: [
            { x: 380, y: 360 },
            { x: 380, y: 260 },
          ],
        },
        {
          id: 'w_clr2',
          points: [
            { x: 540, y: 260 },
            { x: 540, y: 310 },
            { x: 380, y: 310 },
          ],
        },
        {
          id: 'w_clr3',
          points: [
            { x: 700, y: 260 },
            { x: 700, y: 310 },
            { x: 540, y: 310 },
          ],
        },
      ],
    },
  },
];

export function cloneDocument(doc: CircuitDocument): CircuitDocument {
  return {
    mode: doc.mode,
    components: doc.components.map((c) => ({ ...c })),
    wires: doc.wires.map((w) => ({
      id: w.id,
      points: w.points.map((p) => ({ ...p })),
    })),
  };
}
