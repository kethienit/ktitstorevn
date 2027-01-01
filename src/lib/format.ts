const nf = (min: number, max: number) =>
  new Intl.NumberFormat('vi-VN', { minimumFractionDigits: min, maximumFractionDigits: max });

const nf0 = nf(0, 0);
const nf2 = nf(2, 2);

/** 1500000 -> "1.500.000 đ" (dùng non-breaking space để đơn vị đ không bao giờ rớt dòng lẻ) */
export const formatVnd = (n: number) => `${nf0.format(Math.round(n))}\u00A0đ`;

/** Số nguyên có dấu chấm phân cách */
export const formatInt = (n: number) => nf0.format(Math.round(n));

/** Số có 2 chữ số thập phân: 411,87 */
export const formatDec2 = (n: number) => nf2.format(n);

/** Số linh hoạt tối đa `digits` chữ số thập phân */
export const formatNum = (n: number, digits = 2) => nf(0, digits).format(n);

/** Chỉ giữ chữ số, bỏ số 0 ở đầu */
export const onlyDigits = (s: string) => s.replace(/\D/g, '').replace(/^0+(?=\d)/, '');

/** "1500000" -> "1.500.000" */
export const groupThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 300000 -> "300k", 1000000 -> "1 triệu", 1500000 -> "1,5 triệu" */
export function formatCompactVnd(n: number) {
  if (n >= 1_000_000) return `${formatNum(n / 1_000_000, 1)} triệu`;
  if (n >= 1_000) return `${formatNum(n / 1_000, 0)}k`;
  return formatInt(n);
}

/** Thời gian tương đối ngắn gọn */
export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return 'vừa xong';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}
