/**
 * Giải hệ phương trình tuyến tính A * x = z bằng phương pháp
 * Khử Gauss có chọn trụ từng phần (Gaussian Elimination with Partial Pivoting).
 * Trả về null nếu ma trận suy biến (singular — VD: ngắn mạch nguồn áp).
 */
export function solveLinearSystem(A: number[][], z: number[], eps = 1e-12): number[] | null {
  const n = z.length;
  if (n === 0) return [];

  // Tạo bản sao để không làm biến đổi ma trận đầu vào
  const M: number[][] = Array.from({ length: n }, (_, i) => [...A[i], z[i]]);

  for (let col = 0; col < n; col++) {
    // Chọn trụ lớn nhất theo trị tuyệt đối (Partial Pivoting)
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }

    if (maxAbs < eps || !Number.isFinite(maxAbs)) {
      return null; // Ma trận suy biến (singular)
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (factor === 0) continue;
      M[r][col] = 0;
      for (let c = col + 1; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  // Thế ngược (Back Substitution)
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let c = i + 1; c < n; c++) {
      sum -= M[i][c] * x[c];
    }
    x[i] = sum / M[i][i];
    if (!Number.isFinite(x[i])) return null;
  }

  return x;
}
