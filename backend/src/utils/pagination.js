export function parsePageSize(value) {
  const parsed = Number.parseInt(value, 10) || 10;
  return Math.min(1000, Math.max(1, parsed));
}
