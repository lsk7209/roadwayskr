/** Drops items already shown elsewhere on the page, then keeps the first `limit`. */
export function excludeShown<T extends { contentId: number }>(
  items: T[],
  shown: Array<{ contentId: number }>,
  limit: number,
): T[] {
  const shownIds = new Set(shown.map((item) => item.contentId));
  return items.filter((item) => !shownIds.has(item.contentId)).slice(0, limit);
}
