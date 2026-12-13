import type { ComponentType, PinDef } from '../types';

export interface CatalogItem {
  type: ComponentType;
  mode: 'analog' | 'digital';
  name: string;
  shortLabel: string;
  description: string;
  pins: PinDef[];
  defaultValue?: number;
  defaultState?: boolean;
  unitLabel?: string;
}

export const PROBE_COLORS = ['#F59E0B', '#3B82F6', '#EC4899', '#10B981'] as const;

export const CATALOG: CatalogItem[] = [
  // ===== ANALOG =====
  {
    type: 'dc_source',
    mode: 'analog',
    name: 'Nguồn DC',
    shortLabel: 'DC',
    description: 'Nguồn điện áp một chiều (V)',
    defaultValue: 9,
    unitLabel: 'V',
    pins: [
      { id: 'pos', label: '+', dx: 0, dy: -40, direction: 'bidir' },
      { id: 'neg', label: '-', dx: 0, dy: 40, direction: 'bidir' },
    ],
  },
  {
    type: 'ground',
    mode: 'analog',
    name: 'Đất (GND)',
    shortLabel: 'GND',
    description: 'Nút tham chiếu điện thế 0V',
    pins: [{ id: 'gnd', label: '0V', dx: 0, dy: -20, direction: 'bidir' }],
  },
  {
    type: 'resistor',
    mode: 'analog',
    name: 'Điện trở',
    shortLabel: 'R',
    description: 'Điện trở tuyến tính (Ω / kΩ / MΩ)',
    defaultValue: 1000,
    unitLabel: 'Ω',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: 0, direction: 'bidir' },
      { id: 'b', label: 'B', dx: 40, dy: 0, direction: 'bidir' },
    ],
  },
  {
    type: 'capacitor',
    mode: 'analog',
    name: 'Tụ điện',
    shortLabel: 'C',
    description: 'Tụ điện mô phỏng nạp/xả quá độ (µF / mF)',
    defaultValue: 0.001, // 1000 µF
    unitLabel: 'F',
    pins: [
      { id: 'a', label: '+', dx: -40, dy: 0, direction: 'bidir' },
      { id: 'b', label: '-', dx: 40, dy: 0, direction: 'bidir' },
    ],
  },
  {
    type: 'switch',
    mode: 'analog',
    name: 'Công tắc SPST',
    shortLabel: 'SW',
    description: 'Bấm trực tiếp trên Canvas để đóng / ngắt',
    defaultState: true,
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: 0, direction: 'bidir' },
      { id: 'b', label: 'B', dx: 40, dy: 0, direction: 'bidir' },
    ],
  },
  {
    type: 'led',
    mode: 'analog',
    name: 'Đèn LED',
    shortLabel: 'LED',
    description: 'Vf ≈ 2.0V, tối ưu 10–20mA (>30mA cảnh báo cháy)',
    pins: [
      { id: 'anode', label: 'A(+)', dx: -40, dy: 0, direction: 'bidir' },
      { id: 'cathode', label: 'K(-)', dx: 40, dy: 0, direction: 'bidir' },
    ],
  },
  {
    type: 'voltage_probe',
    mode: 'analog',
    name: 'Đầu dò áp',
    shortLabel: 'V-Probe',
    description: 'Đo điện áp nút và vẽ lên Máy hiện sóng',
    pins: [{ id: 'in', label: 'V', dx: 0, dy: 20, direction: 'in' }],
  },

  // ===== DIGITAL =====
  {
    type: 'logic_input',
    mode: 'digital',
    name: 'Nút gạt (0/1)',
    shortLabel: 'IN',
    description: 'Bấm trực tiếp để đảo mức 0 ↔ 1',
    defaultState: false,
    pins: [{ id: 'out', label: 'OUT', dx: 40, dy: 0, direction: 'out' }],
  },
  {
    type: 'clock',
    mode: 'digital',
    name: 'Xung nhịp (CLK)',
    shortLabel: 'CLK',
    description: 'Tự đảo 0 ↔ 1 theo tần số (0.5 – 10 Hz)',
    defaultValue: 1,
    unitLabel: 'Hz',
    pins: [{ id: 'out', label: 'CLK', dx: 40, dy: 0, direction: 'out' }],
  },
  {
    type: 'gate_and',
    mode: 'digital',
    name: 'Cổng AND',
    shortLabel: 'AND',
    description: 'Ngõ ra = 1 khi cả hai ngõ vào = 1',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_or',
    mode: 'digital',
    name: 'Cổng OR',
    shortLabel: 'OR',
    description: 'Ngõ ra = 1 khi ít nhất một ngõ vào = 1',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_not',
    mode: 'digital',
    name: 'Cổng NOT',
    shortLabel: 'NOT',
    description: 'Đảo trạng thái tín hiệu (0 ↔ 1)',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: 0, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_nand',
    mode: 'digital',
    name: 'Cổng NAND',
    shortLabel: 'NAND',
    description: 'Đảo của cổng AND',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_nor',
    mode: 'digital',
    name: 'Cổng NOR',
    shortLabel: 'NOR',
    description: 'Đảo của cổng OR (dùng ghép SR Latch)',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_xor',
    mode: 'digital',
    name: 'Cổng XOR',
    shortLabel: 'XOR',
    description: 'Ngõ ra = 1 khi hai ngõ vào khác nhau',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'gate_xnor',
    mode: 'digital',
    name: 'Cổng XNOR',
    shortLabel: 'XNOR',
    description: 'Ngõ ra = 1 khi hai ngõ vào bằng nhau',
    pins: [
      { id: 'a', label: 'A', dx: -40, dy: -20, direction: 'in' },
      { id: 'b', label: 'B', dx: -40, dy: 20, direction: 'in' },
      { id: 'out', label: 'Y', dx: 40, dy: 0, direction: 'out' },
    ],
  },
  {
    type: 'sr_latch',
    mode: 'digital',
    name: 'SR Latch',
    shortLabel: 'SR',
    description: 'Mạch chốt nhớ Set / Reset',
    pins: [
      { id: 's', label: 'S', dx: -40, dy: -20, direction: 'in' },
      { id: 'r', label: 'R', dx: -40, dy: 20, direction: 'in' },
      { id: 'q', label: 'Q', dx: 40, dy: -20, direction: 'out' },
      { id: 'qn', label: 'Q̄', dx: 40, dy: 20, direction: 'out' },
    ],
  },
  {
    type: 'd_ff',
    mode: 'digital',
    name: 'D Flip-Flop',
    shortLabel: 'DFF',
    description: 'Kích cạnh lên (Rising Edge), có chân CLR',
    pins: [
      { id: 'd', label: 'D', dx: -40, dy: -20, direction: 'in' },
      { id: 'clk', label: 'CLK', dx: -40, dy: 20, direction: 'in' },
      { id: 'clr', label: 'CLR', dx: 0, dy: 40, direction: 'in' },
      { id: 'q', label: 'Q', dx: 40, dy: -20, direction: 'out' },
      { id: 'qn', label: 'Q̄', dx: 40, dy: 20, direction: 'out' },
    ],
  },
  {
    type: 'logic_led',
    mode: 'digital',
    name: 'LED Logic',
    shortLabel: 'LED',
    description: 'Phát sáng khi tín hiệu đầu vào = 1',
    pins: [{ id: 'in', label: 'IN', dx: -40, dy: 0, direction: 'in' }],
  },
  {
    type: 'seven_seg',
    mode: 'digital',
    name: 'LED 7 Đoạn',
    shortLabel: '7-SEG',
    description: 'Nhận 4 bit BCD (D3..D0) hiển thị 0–9 / A–F',
    pins: [
      { id: 'd0', label: 'D0', dx: -40, dy: -40, direction: 'in' },
      { id: 'd1', label: 'D1', dx: -40, dy: -20, direction: 'in' },
      { id: 'd2', label: 'D2', dx: -40, dy: 0, direction: 'in' },
      { id: 'd3', label: 'D3', dx: -40, dy: 20, direction: 'in' },
    ],
  },
  {
    type: 'logic_probe',
    mode: 'digital',
    name: 'Đầu dò Logic',
    shortLabel: 'L-Probe',
    description: 'Gắn vào dây để vẽ sóng vuông trên Oscilloscope',
    pins: [{ id: 'in', label: 'IN', dx: 0, dy: 20, direction: 'in' }],
  },
];

export const CATALOG_MAP = new Map<ComponentType, CatalogItem>(CATALOG.map((c) => [c.type, c]));

export function getComponentPins(type: ComponentType): PinDef[] {
  return CATALOG_MAP.get(type)?.pins ?? [];
}
