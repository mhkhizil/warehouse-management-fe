import React, { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select } from "./select";
import {
  buildPageItems,
  DEFAULT_PAGE_SIZE_OPTIONS,
  getVisibleRange,
} from "@/lib/utils/pagination";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Types for the data table
export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  render?: (item: T) => ReactNode;
  className?: string;
}

export interface Action<T> {
  label: string;
  icon?: React.ElementType;
  onClick: (item: T) => void;
  disabled?: (item: T) => boolean;
  variant?: "default" | "destructive" | "secondary";
  adminOnly?: boolean;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  actions?: Action<T>[];
  isLoading?: boolean;
  loadingText?: string;
  emptyText?: string;
  currentUser?: { isAdmin?: () => boolean } | null;
  bypassAdminChecks?: boolean; // New prop to bypass admin restrictions
  // Pagination
  currentPage?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  /** Enables the "rows per page" selector when provided. */
  onPageSizeChange?: (pageSize: number) => void;
  /** Choices offered by the "rows per page" selector. */
  pageSizeOptions?: number[];
  // Sorting
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
  getSortIcon?: (field: string) => ReactNode;
  // Actions
  onView?: (item: T) => void;
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  // Custom renderers
  renderAvatar?: (item: T) => ReactNode;
  renderStatus?: (item: T) => ReactNode;
  renderDate?: (date: Date | string | undefined) => string;
}

export function DataTable<T extends { id: string | number }>({
  data,
  columns,
  actions = [],
  isLoading = false,
  loadingText = "Loading...",
  emptyText = "No data found",
  currentUser,
  bypassAdminChecks = false,
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [...DEFAULT_PAGE_SIZE_OPTIONS],
  // sortBy,
  // sortOrder,
  onSort,
  getSortIcon,
  onView,
  onEdit,
  onDelete,
  renderAvatar,
  renderStatus,
  renderDate,
}: DataTableProps<T>) {
  const { t } = useTranslation();

  // Clamp so the control never renders an out-of-range state (e.g. page 3 of 2
  // right after a filter reduced the result set).
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(currentPage, 1), safeTotalPages);
  const { from: rangeFrom, to: rangeTo } = getVisibleRange(
    safePage,
    pageSize,
    totalItems
  );
  const pageItems = buildPageItems(safePage, safeTotalPages);
  const canGoPrevious = safePage > 1;
  const canGoNext = safePage < safeTotalPages;

  /**
   * Admin gating is **fail-closed**: an `adminOnly` action is blocked unless the
   * current user is an admin, or the caller explicitly opts out with
   * `bypassAdminChecks` (e.g. a module where the backend allows every user).
   * Missing `currentUser` therefore denies instead of allowing.
   */
  const isAdmin = currentUser?.isAdmin?.() ?? false;
  const denyAdminActions = !bypassAdminChecks && !isAdmin;

  const handleSort = (field: string) => {
    if (onSort) {
      onSort(field);
    }
  };

  const handlePageChange = (page: number) => {
    if (onPageChange) {
      onPageChange(page);
    }
  };

  const renderCell = (item: T, column: Column<T>) => {
    if (column.render) {
      return column.render(item);
    }

    // Default rendering based on column key
    const value = (item as Record<string, unknown>)[column.key];

    if (column.key === "avatar" && renderAvatar) {
      return renderAvatar(item);
    }

    if (column.key === "status" && renderStatus) {
      return renderStatus(item);
    }

    if (column.key.includes("Date") && renderDate) {
      return renderDate(value as string | Date | undefined);
    }

    if (typeof value === "boolean") {
      return (
        <Badge variant={value ? "default" : "secondary"}>
          {value ? "Yes" : "No"}
        </Badge>
      );
    }

    return (value as ReactNode) || "-";
  };

  if (isLoading && data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{loadingText}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <Table
        aria-busy={isLoading}
        className={cn(
          "transition-opacity",
          // Dim the previous rows while a new page / page size is being fetched
          isLoading && data.length > 0 && "opacity-60"
        )}
      >
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key} className={column.className}>
                {column.sortable ? (
                  <button
                    className="flex items-center gap-2 hover:text-primary transition-colors"
                    onClick={() => handleSort(column.key)}
                  >
                    {column.header}
                    {getSortIcon && getSortIcon(column.key)}
                  </button>
                ) : (
                  column.header
                )}
              </TableHead>
            ))}
            {(actions.length > 0 || onView || onEdit || onDelete) && (
              <TableHead className="w-[100px]">Actions</TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={
                  columns.length +
                  (actions.length > 0 || onView || onEdit || onDelete ? 1 : 0)
                }
                className="h-32 text-center text-muted-foreground"
              >
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            data.map((item) => (
              <TableRow key={item.id}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {renderCell(item, column)}
                  </TableCell>
                ))}
                {(actions.length > 0 || onView || onEdit || onDelete) && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {/* Default actions */}
                        {onView && (
                          <DropdownMenuItem onClick={() => onView(item)}>
                            View
                          </DropdownMenuItem>
                        )}
                        {onEdit && (
                          <DropdownMenuItem
                            onClick={() => onEdit(item)}
                            disabled={denyAdminActions}
                            className={
                              denyAdminActions
                                ? "opacity-50 cursor-not-allowed"
                                : ""
                            }
                          >
                            Edit
                            {denyAdminActions && (
                              <span className="ml-auto text-xs">
                                (Admin Only)
                              </span>
                            )}
                          </DropdownMenuItem>
                        )}
                        {onDelete && (
                          <DropdownMenuItem
                            onClick={() => onDelete(item)}
                            disabled={denyAdminActions}
                            className={cn(
                              "text-destructive",
                              denyAdminActions && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            Delete
                            {denyAdminActions && (
                              <span className="ml-auto text-xs">
                                (Admin Only)
                              </span>
                            )}
                          </DropdownMenuItem>
                        )}

                        {/* Custom actions */}
                        {actions.map((action, index) => {
                          // Fail closed: an `adminOnly` action is disabled unless the
                          // caller explicitly bypasses the checks (`bypassAdminChecks`).
                          const isAdminOnlyBlocked =
                            action.adminOnly && denyAdminActions;

                          const isDisabled =
                            action.disabled?.(item) ||
                            isAdminOnlyBlocked ||
                            false;

                          return (
                            <DropdownMenuItem
                              key={index}
                              onClick={() => action.onClick(item)}
                              disabled={isDisabled}
                              className={cn(
                                action.variant === "destructive" &&
                                  "text-destructive",
                                isDisabled && "opacity-50 cursor-not-allowed"
                              )}
                            >
                              {action.icon && (
                                <action.icon className="mr-2 h-4 w-4" />
                              )}
                              {action.label}
                              {isAdminOnlyBlocked && (
                                <span className="ml-auto text-xs">
                                  (Admin Only)
                                </span>
                              )}
                            </DropdownMenuItem>
                          );
                        })}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Pagination */}
      {onPageChange && (
        <nav
          aria-label={t("pagination.label")}
          className="flex flex-col gap-3 border-t px-2 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p
            className="text-sm text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            {totalItems === 0
              ? t("pagination.noResults")
              : t("pagination.showingRange", {
                  from: rangeFrom,
                  to: rangeTo,
                  total: totalItems,
                })}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {totalItems > 0 && onPageSizeChange && (
              <div className="flex items-center gap-2">
                <span className="hidden text-sm text-muted-foreground sm:inline">
                  {t("pagination.rowsPerPage")}
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(value) => onPageSizeChange(Number(value))}
                  options={pageSizeOptions.map((size) => ({
                    value: String(size),
                    label: String(size),
                  }))}
                  className="h-9"
                  minWidth="w-[4.5rem]"
                />
              </div>
            )}

            <div
              className={cn(
                "flex items-center gap-1",
                totalItems === 0 && "hidden"
              )}
            >
              <Button
                variant="outline"
                size="sm"
                className="h-9 w-9 p-0"
                onClick={() => handlePageChange(1)}
                disabled={!canGoPrevious}
                aria-label={t("pagination.first")}
                title={t("pagination.first")}
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-1"
                onClick={() => handlePageChange(safePage - 1)}
                disabled={!canGoPrevious}
                aria-label={t("pagination.previous")}
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {t("pagination.previous")}
                </span>
              </Button>

              {/* Numeric pages on >=sm, compact "Page X of Y" on mobile */}
              <div className="hidden items-center gap-1 sm:flex">
                {pageItems.map((item, index) =>
                  item === "ellipsis" ? (
                    <span
                      key={`ellipsis-${index}`}
                      className="flex h-9 w-9 items-center justify-center text-muted-foreground"
                      aria-hidden="true"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </span>
                  ) : (
                    <Button
                      key={item}
                      variant={item === safePage ? "default" : "outline"}
                      size="sm"
                      className="h-9 min-w-9 px-2 tabular-nums"
                      onClick={() => handlePageChange(item)}
                      aria-label={t("pagination.pageNumber", { page: item })}
                      aria-current={item === safePage ? "page" : undefined}
                    >
                      {item}
                    </Button>
                  )
                )}
              </div>
              <span className="px-1 text-sm text-muted-foreground tabular-nums sm:hidden">
                {t("pagination.pageOf", {
                  current: safePage,
                  total: safeTotalPages,
                })}
              </span>

              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-1"
                onClick={() => handlePageChange(safePage + 1)}
                disabled={!canGoNext}
                aria-label={t("pagination.next")}
              >
                <span className="hidden sm:inline">{t("pagination.next")}</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9 w-9 p-0"
                onClick={() => handlePageChange(safeTotalPages)}
                disabled={!canGoNext}
                aria-label={t("pagination.last")}
                title={t("pagination.last")}
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </nav>
      )}
    </div>
  );
}
