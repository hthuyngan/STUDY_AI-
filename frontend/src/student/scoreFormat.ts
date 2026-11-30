/** Formats assessment score values on their declared scale, preserving zero and unknown values. */
export function scoreOutOfTen(value: number | null | undefined, scale: 'fraction' | 'ten' = 'fraction', maximum = 10): string {
  if (value == null || !Number.isFinite(value) || !Number.isFinite(maximum) || maximum <= 0) return '—'
  const normalized = scale === 'fraction' ? value * maximum : value
  return `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(normalized)} / ${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(maximum)}`
}
