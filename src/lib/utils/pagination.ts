/**
 * Pagination helpers shared by the table footer (`DataTable`) and other list screens.
 */

/** Rows-per-page choices offered by the table footer. */
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/**
 * Builds the windowed page list for a pagination control, e.g. `1 … 4 5 6 … 20`
 * instead of rendering one button per page.
 *
 * - ≤ 7 pages → every page number
 * - otherwise → first, last, current ± 1, with `"ellipsis"` markers for the gaps
 */
export function buildPageItems(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  // Near the start: 1 2 3 4 … last
  if (currentPage <= 3) {
    return [1, 2, 3, 4, "ellipsis", totalPages];
  }

  // Near the end: 1 … last-3 last-2 last-1 last
  if (currentPage >= totalPages - 2) {
    return [
      1,
      "ellipsis",
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  // Anywhere else: 1 … current-1 current current+1 … last
  return [
    1,
    "ellipsis",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis",
    totalPages,
  ];
}

/**
 * Resolves the visible range for the "Showing X–Y of Z" label.
 * Returns `from = 0, to = 0` when there are no items.
 */
export function getVisibleRange(
  currentPage: number,
  pageSize: number,
  totalItems: number
): { from: number; to: number } {
  if (totalItems <= 0) return { from: 0, to: 0 };

  const safePage = Math.max(currentPage, 1);
  const from = (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, totalItems);

  return { from: Math.min(from, totalItems), to };
}
