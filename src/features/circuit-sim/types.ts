export type CircuitMode = 'analog' | 'digital';

export type AnalogComponentType =
  | 'dc_source'
  | 'ground'
  | 'resistor'
  | 'capacitor'
  | 'switch'
  | 'led'
  | 'voltage_probe';

export type DigitalComponentType =
  | 'logic_input'
  | 'clock'
  | 'gate_and'
  | 'gate_or'
  | 'gate_not'
  | 'gate_nand'
  | 'gate_nor'
  | 'gate_xor'
  | 'gate_xnor'
  | 'sr_latch'
  | 'd_ff'
  | 'logic_led'
  | 'seven_seg'
  | 'logic_probe';

export type ComponentType = AnalogComponentType | DigitalComponentType;

export type LogicLevel = 0 | 1 | 'X';

export interface PinDef {
  id: string;
  label: string;
  /** Tọa độ tương đối so với tâm linh kiện (đơn vị px trên lưới 20px) */
  dx: number;
  dy: number;
  direction?: 'in' | 'out' | 'bidir';
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;
  label: string;
  x: number;
  y: number;
  /** Góc xoay: 0 | 90 | 180 | 270 */
  rotation: number;
  /** Giá trị số: V (dc_source), Ω (resistor), F (capacitor), Hz (clock) */
  value?: number;
  /** Trạng thái bật/tắt: công tắc đóng/mở hoặc nút gạt logic 0/1 */
  state?: boolean;
  /** Màu kênh cho đầu dò (Oscilloscope) */
  probeColor?: string;
}

export interface WirePoint {
  x: number;
  y: number;
}

export interface CircuitWire {
  id: string;
  points: WirePoint[];
}

export interface CircuitDocument {
  mode: CircuitMode;
  components: CircuitComponent[];
  wires: CircuitWire[];
}

export interface AnalogComponentReading {
  voltageDrop: number;
  current: number;
  power: number;
  ledBrightness?: number;
  ledBurned?: boolean;
}

export type SimWarningCode = 'NO_GND' | 'SHORT_CIRCUIT' | 'LED_OVERCURRENT';

export interface SimWarning {
  code: SimWarningCode;
  message: string;
  componentId?: string;
}

export interface AnalogSolveResult {
  ok: boolean;
  warnings: SimWarning[];
  /** Điện thế (V) theo pinKey "compId:pinId" */
  pinVoltages: Record<string, number>;
  /** Điện thế (V) theo wireId */
  wireVoltages: Record<string, number>;
  /** Dòng điện ước lượng trên từng dây dẫn (A, có dấu thể hiện chiều) */
  wireCurrents: Record<string, number>;
  /** Thông số đo theo componentId */
  readings: Record<string, AnalogComponentReading>;
  /** Giá trị tức thời của từng đầu dò (probeId -> V) */
  probeValues: Record<string, number>;
  /** Điện áp tụ điện (compId -> V) để chuyển sang bước kế tiếp */
  capacitorVoltages: Record<string, number>;
}

export interface DigitalInternalState {
  /** Đầu ra hiện tại của từng chân "compId:pinId" */
  pinOutputs: Record<string, LogicLevel>;
  /** Trạng thái bên trong của các phần tử nhớ (DFF, SR Latch, Clock) */
  mem: Record<string, { q: LogicLevel; prevClk: LogicLevel; clockAccum: number; clockOut: 0 | 1 }>;
}

export interface DigitalStepResult {
  state: DigitalInternalState;
  /** Trạng thái mức logic tại mỗi chân "compId:pinId" */
  pinLevels: Record<string, LogicLevel>;
  /** Trạng thái mức logic của từng dây dẫn */
  wireLevels: Record<string, LogicLevel>;
  /** Giá trị 0/1 của từng đầu dò logic (probeId -> 0 | 1 | NaN) */
  probeValues: Record<string, number>;
  /** Giá trị giải mã 0..15 của từng LED 7 đoạn (compId -> number | null) */
  sevenSegValues: Record<string, number | null>;
}
