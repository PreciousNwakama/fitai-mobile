export function carouselIndex(offset: number, width: number, count: number) {
  if (!Number.isFinite(offset) || !Number.isFinite(width) || width <= 0 || count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(offset / width)));
}
export function clampCarouselIndex(index: number, count: number) {
  return Math.max(0, Math.min(Math.max(0, count - 1), index));
}
