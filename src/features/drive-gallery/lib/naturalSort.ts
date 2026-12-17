/**
 * So sánh chuỗi theo thứ tự tự nhiên (natural sort): IMG_2 đứng trước IMG_10.
 */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

export function sortByNaturalName<T extends { name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => naturalCompare(a.name, b.name));
}
