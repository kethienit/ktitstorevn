import type { CircuitComponent, CircuitWire, PinDef, WirePoint } from '../types';

export class UnionFind {
  private parent = new Map<string, string>();

  add(x: string) {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

/** Tính tọa độ thế giới của 1 chân linh kiện sau khi xoay góc 0/90/180/270 */
export function getPinWorldPos(comp: CircuitComponent, pin: PinDef): WirePoint {
  const rad = ((comp.rotation % 360) * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));
  return {
    x: Math.round(comp.x + pin.dx * cos - pin.dy * sin),
    y: Math.round(comp.y + pin.dx * sin + pin.dy * cos),
  };
}

/** Kiểm tra điểm p có nằm trên đoạn thẳng vuông góc (a -> b) hay không */
export function pointOnOrthogonalSegment(p: WirePoint, a: WirePoint, b: WirePoint, tol = 2): boolean {
  if (Math.abs(a.x - b.x) <= tol && Math.abs(p.x - a.x) <= tol) {
    return p.y >= Math.min(a.y, b.y) - tol && p.y <= Math.max(a.y, b.y) + tol;
  }
  if (Math.abs(a.y - b.y) <= tol && Math.abs(p.y - a.y) <= tol) {
    return p.x >= Math.min(a.x, b.x) - tol && p.x <= Math.max(a.x, b.x) + tol;
  }
  return false;
}

export interface Netlist {
  uf: UnionFind;
  /** Pin key "compId:pinId" -> root net id */
  pinToNet: Map<string, string>;
  /** Wire id -> root net id */
  wireToNet: Map<string, string>;
  /** Các điểm giao chữ T (Junction) để vẽ chấm tròn trên Canvas */
  junctions: WirePoint[];
}

/**
 * Xây dựng Netlist bằng thuật toán Union-Find:
 * Gộp tất cả các chân linh kiện và dây dẫn chạm nhau (kể cả nối chữ T vào giữa dây) thành các nút điện thế.
 */
export function buildNetlist(
  components: CircuitComponent[],
  wires: CircuitWire[],
  getPins: (type: CircuitComponent['type']) => PinDef[],
): Netlist {
  const uf = new UnionFind();
  const pinCoords: Array<{ key: string; pt: WirePoint }> = [];
  const coordMap = new Map<string, string>();

  const coordKey = (p: WirePoint) => `${Math.round(p.x)},${Math.round(p.y)}`;

  // 1. Đăng ký toàn bộ chân linh kiện
  for (const comp of components) {
    for (const pin of getPins(comp.type)) {
      const key = `${comp.id}:${pin.id}`;
      const pt = getPinWorldPos(comp, pin);
      uf.add(key);
      pinCoords.push({ key, pt });

      const ck = coordKey(pt);
      const existing = coordMap.get(ck);
      if (existing) uf.union(existing, key);
      else coordMap.set(ck, key);
    }
  }

  // 2. Đăng ký các dây dẫn và gộp các điểm đầu/cuối trùng nhau
  for (const w of wires) {
    if (w.points.length < 2) continue;
    const wKey = `wire:${w.id}`;
    uf.add(wKey);

    for (const pt of [w.points[0], w.points[w.points.length - 1]]) {
      const ck = coordKey(pt);
      const existing = coordMap.get(ck);
      if (existing) uf.union(existing, wKey);
      else coordMap.set(ck, wKey);
    }
  }

  // 3. Kiểm tra giao điểm T-junction: chân linh kiện hoặc đầu dây chạm vào thân dây khác
  const junctionSet = new Map<string, WirePoint>();
  for (const w of wires) {
    if (w.points.length < 2) continue;
    const wKey = `wire:${w.id}`;

    for (let s = 0; s < w.points.length - 1; s++) {
      const a = w.points[s];
      const b = w.points[s + 1];

      // Chân linh kiện nằm trên thân dây
      for (const pc of pinCoords) {
        if (pointOnOrthogonalSegment(pc.pt, a, b)) {
          uf.union(pc.key, wKey);
        }
      }

      // Đầu/cuối của dây khác chạm vào thân dây này -> Junction!
      for (const other of wires) {
        if (other.id === w.id || other.points.length < 2) continue;
        const otherKey = `wire:${other.id}`;
        const endpoints = [other.points[0], other.points[other.points.length - 1]];
        for (const ep of endpoints) {
          if (pointOnOrthogonalSegment(ep, a, b)) {
            uf.union(otherKey, wKey);
            // Nếu điểm chạm không phải là đầu/cuối của dây w thì đánh dấu chấm Junction
            const isEndpointOfW =
              (Math.abs(ep.x - w.points[0].x) <= 2 && Math.abs(ep.y - w.points[0].y) <= 2) ||
              (Math.abs(ep.x - w.points[w.points.length - 1].x) <= 2 &&
                Math.abs(ep.y - w.points[w.points.length - 1].y) <= 2);
            if (!isEndpointOfW) {
              junctionSet.set(coordKey(ep), ep);
            }
          }
        }
      }
    }
  }

  const pinToNet = new Map<string, string>();
  for (const pc of pinCoords) {
    pinToNet.set(pc.key, uf.find(pc.key));
  }

  const wireToNet = new Map<string, string>();
  for (const w of wires) {
    if (w.points.length >= 2) {
      wireToNet.set(w.id, uf.find(`wire:${w.id}`));
    }
  }

  return { uf, pinToNet, wireToNet, junctions: Array.from(junctionSet.values()) };
}
