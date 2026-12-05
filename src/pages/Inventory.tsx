import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Package, AlertTriangle, PackageX } from "lucide-react";
import { useItemManagement } from "@/core/presentation/hooks/useItemManagement";
import { Item, ItemStockStatus } from "../core/domain/entities/Item";
import { CreateItemDTO, UpdateItemDTO } from "../core/application/dtos/ItemDTO";
import { useDateFormatter, useNumberFormatter } from "@/lib/i18n/formatters";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import CarPartsLoader from "@/components/reassembledComps/car-parts-loader";
import {
  DataTable,
  ConfirmModal,
  Header,
  HeaderButton,
  StatsCard,
  StatsGrid,
  SearchSorts,
  useFilterIndicators,
} from "@/components/reassembledComps";
import { getItemColumns, getItemActions, ItemModal } from "@/components/items";
import type { ItemFormValues } from "@/components/items";
import { useToast } from "@/hooks/use-toast";
import { useItemExport } from "@/hooks/useExport";
import { useItemDataLoader } from "@/hooks/useDataLoader";

type ItemSortBy = "name" | "price" | "stockQuantity" | "updatedAt";

export default function Inventory() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { formatDate } = useDateFormatter();
  const { formatCurrency } = useNumberFormatter();

  const {
    items,
    allItems,
    totalItems,
    selectedItem,
    components,
    availability,
    units,
    isLoading,
    error,
    loadItems,
    loadAllItems,
    loadItemById,
    createItem,
    updateItem,
    deleteItem,
    loadComponents,
    addComponent,
    removeComponent,
    loadAvailability,
    loadUnits,
    registerUnits,
    installUnit,
    detachUnit,
    scrapUnit,
    searchItems,
    searchItemsByBrand,
    filterBySellable,
    clearError,
    clearSelectedItem,
  } = useItemManagement();

  const [searchTerm, setSearchTerm] = useState("");
  const [searchType, setSearchType] = useState<"name" | "brand" | "type">(
    "name"
  );
  const [sellableFilter, setSellableFilter] = useState<
    "ALL" | "SELLABLE" | "NOT_SELLABLE"
  >("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  // Empty = keep the backend order (createdAt desc); sorting is client-side per page
  const [sortBy, setSortBy] = useState<ItemSortBy | "">("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalVariant, setModalVariant] = useState<"create" | "edit">("create");
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(
    null
  );
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  const filterIndicators = useFilterIndicators();
  const { handleExport, isExportDisabled } = useItemExport(items);

  const { loadData } = useItemDataLoader({
    searchByName: searchItems,
    searchByBrand: searchItemsByBrand,
    searchByType: (term, take, skip) =>
      loadItems({ type: term, take, skip }),
    filterBySellable: (value, take, skip) =>
      filterBySellable(value === "SELLABLE", take, skip),
    loadAll: loadItems,
  });

  const loadItemsData = async () => {
    await loadData(searchTerm, searchType, sellableFilter, currentPage, pageSize);
  };

  // Load the first page + the catalogue used by the parent/component selects
  useEffect(() => {
    loadItemsData();
    loadAllItems();
    // `pageSize` is a dependency so the list refetches when rows-per-page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize, sellableFilter, searchTerm, searchType]);

  /**
   * `GET /items` has no sort parameters: the backend returns `createdAt desc` and the
   * page sorts the current page locally only after the user picks a column.
   */
  const sortedItems = useMemo(() => {
    if (!sortBy) return items;

    const direction = sortOrder === "asc" ? 1 : -1;
    return [...items].sort((a, b) => {
      switch (sortBy) {
        case "price":
          return (a.price - b.price) * direction;
        case "stockQuantity":
          return (a.stockQuantity - b.stockQuantity) * direction;
        case "updatedAt":
          return (
            (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) *
            direction
          );
        default:
          return a.name.localeCompare(b.name) * direction;
      }
    });
  }, [items, sortBy, sortOrder]);

  const getStockStatusVariant = (
    status: ItemStockStatus
  ): "success" | "warning" | "destructive" | "secondary" => {
    switch (status) {
      case "IN_STOCK":
        return "success";
      case "LOW_STOCK":
        return "warning";
      case "OUT_OF_STOCK":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const getStockStatusLabel = (status: ItemStockStatus) => {
    switch (status) {
      case "IN_STOCK":
        return t("items.inStock");
      case "LOW_STOCK":
        return t("items.lowStock");
      case "OUT_OF_STOCK":
        return t("items.outOfStock");
      default:
        return t("items.untracked");
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    await loadItemsData();
  };

  const handleClearSearch = () => {
    setSearchTerm("");
    setCurrentPage(1);
    filterIndicators.clearFilter("search");
  };

  const handleSellableFilter = (value: "ALL" | "SELLABLE" | "NOT_SELLABLE") => {
    setSellableFilter(value);
    setCurrentPage(1);

    if (value !== "ALL") {
      const label =
        value === "SELLABLE" ? t("items.sellable") : t("items.notSellable");
      filterIndicators.addFilter("sellable", t("items.sellable"), label, () =>
        handleSellableFilter("ALL")
      );
    } else {
      filterIndicators.clearFilter("sellable");
    }
  };

  const handleSort = (field: string) => {
    const validFields: ItemSortBy[] = [
      "name",
      "price",
      "stockQuantity",
      "updatedAt",
    ];
    const validField = validFields.find((candidate) => candidate === field);
    if (!validField) return;

    if (sortBy === validField) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(validField);
      setSortOrder("asc");
    }

    filterIndicators.addFilter(
      "sort",
      t("common.sort"),
      `${validField} (${sortOrder})`,
      () => {
        setSortBy("name");
        setSortOrder("asc");
        filterIndicators.clearFilter("sort");
      }
    );

    setCurrentPage(1);
  };

  const handleClearAllFilters = () => {
    setSearchTerm("");
    setSellableFilter("ALL");
    setSortBy("name");
    setSortOrder("asc");
    setCurrentPage(1);
    filterIndicators.clearAllFilters();
  };

  const handleAddItem = () => {
    setEditingItem(null);
    setModalVariant("create");
    setIsModalOpen(true);
  };

  const handleEditItem = (item: Item) => {
    setEditingItem(item);
    setModalVariant("edit");
    setIsModalOpen(true);
  };

  const handleViewItem = async (item: Item) => {
    await loadItemById(item.id);
    await Promise.all([
      loadComponents(item.id),
      loadAvailability(item.id),
      loadUnits(item.id),
    ]);
    setIsViewModalOpen(true);
  };

  const handleSaveItem = async (values: ItemFormValues) => {
    try {
      const base = {
        name: values.name,
        brand: values.brand || undefined,
        type: values.type || undefined,
        price: Number(values.price),
        isSellable: values.isSellable === "true",
        remarks: values.remarks || undefined,
        parentItemId: values.parentItemId
          ? Number(values.parentItemId)
          : undefined,
      };

      if (editingItem) {
        // Only send fields the backend accepts on PUT /items/:id
        // (`initialQuantity`/`refillAlert` are create-only stock fields).
        const payload: UpdateItemDTO = {
          ...base,
          stockQuantity:
            values.stockQuantity !== ""
              ? Number(values.stockQuantity)
              : undefined,
          trackingMode:
            values.trackingMode !== editingItem.trackingMode
              ? values.trackingMode
              : undefined,
        };
        await updateItem(editingItem.id, payload);
        toast({
          title: t("common.success"),
          description: t("items.itemUpdated"),
          variant: "success",
        });
      } else {
        const payload: CreateItemDTO = {
          ...base,
          // The API validates initialQuantity with IsPositive() -> omit when empty
          initialQuantity:
            values.initialQuantity !== ""
              ? Number(values.initialQuantity)
              : undefined,
          refillAlert: values.refillAlert === "true",
          trackingMode: values.trackingMode,
        };
        await createItem(payload);
        toast({
          title: t("common.success"),
          description: t("items.itemCreated"),
          variant: "success",
        });
      }

      setIsModalOpen(false);
      setEditingItem(null);
      await loadItemsData();
      await loadAllItems();
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToSaveItem"),
        variant: "destructive",
      });
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    try {
      await deleteItem(itemId);
      setShowDeleteConfirm(null);
      toast({
        title: t("common.success"),
        description: t("items.itemDeleted"),
        variant: "success",
      });
      await loadItemsData();
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToDeleteItem"),
        variant: "destructive",
      });
    }
  };

  const handleAddComponent = async (
    componentItemId: number,
    quantity: number
  ) => {
    if (!selectedItem) return;

    try {
      await addComponent(selectedItem.id, { componentItemId, quantity });
      toast({
        title: t("common.success"),
        description: t("items.componentAdded"),
        variant: "success",
      });
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToAddComponent"),
        variant: "destructive",
      });
    }
  };

  const handleRemoveComponent = async (componentItemId: number) => {
    if (!selectedItem) return;

    try {
      await removeComponent(selectedItem.id, componentItemId);
      toast({
        title: t("common.success"),
        description: t("items.componentRemoved"),
        variant: "success",
      });
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error
            ? err.message
            : t("items.failedToRemoveComponent"),
        variant: "destructive",
      });
    }
  };

  const handleRegisterUnits = async (serials: string[]) => {
    if (!selectedItem) return;

    try {
      const created = await registerUnits(selectedItem.id, serials);
      toast({
        title: t("common.success"),
        description: t("items.unitsRegistered", { count: created.length }),
        variant: "success",
      });
      // Stock quantity is incremented by the API
      await loadAvailability(selectedItem.id);
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToRegisterUnits"),
        variant: "destructive",
      });
    }
  };

  const handleInstallUnit = async (unitId: number, parentUnitId: number) => {
    try {
      await installUnit(unitId, parentUnitId);
      toast({
        title: t("common.success"),
        description: t("items.unitInstalled_message"),
        variant: "success",
      });
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToInstallUnit"),
        variant: "destructive",
      });
    }
  };

  const handleDetachUnit = async (unitId: number) => {
    try {
      await detachUnit(unitId);
      toast({
        title: t("common.success"),
        description: t("items.unitDetached"),
        variant: "success",
      });
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToDetachUnit"),
        variant: "destructive",
      });
    }
  };

  const handleScrapUnit = async (unitId: number, reason?: string) => {
    try {
      await scrapUnit(unitId, reason);
      if (selectedItem) {
        await loadAvailability(selectedItem.id);
      }
      toast({
        title: t("common.success"),
        description: t("items.unitScrapped_message"),
        variant: "success",
      });
    } catch (err) {
      toast({
        title: t("common.error"),
        description:
          err instanceof Error ? err.message : t("items.failedToScrapUnit"),
        variant: "destructive",
      });
    }
  };

  const totalPages = Math.ceil(totalItems / pageSize);
  const lowStockCount = items.filter(
    (item) => item.getStockStatus() === "LOW_STOCK"
  ).length;
  const outOfStockCount = items.filter(
    (item) => item.getStockStatus() === "OUT_OF_STOCK"
  ).length;

  const parentOptions = useMemo(
    () => [
      { value: "", label: t("items.noParent") },
      ...allItems
        .filter((candidate) => candidate.id !== editingItem?.id)
        .map((candidate) => ({
          value: String(candidate.id),
          label: candidate.name,
        })),
    ],
    [allItems, editingItem, t]
  );

  const componentOptions = useMemo(
    () =>
      allItems
        .filter((candidate) => candidate.id !== selectedItem?.id)
        .map((candidate) => ({
          value: String(candidate.id),
          label: candidate.name,
        })),
    [allItems, selectedItem]
  );

  /**
   * Keep the "search" filter chip in sync with the current search term
   * (same pattern as the Customers / Suppliers / Users pages).
   */
  React.useEffect(() => {
    if (searchTerm.trim()) {
      filterIndicators.addFilter("search", searchType, searchTerm, () =>
        handleClearSearch()
      );
    } else {
      filterIndicators.clearFilter("search");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, searchType]);

  return (
    <div className="space-y-6">
      <Header title={t("items.title")} description={t("items.description")}>
        <HeaderButton onClick={handleAddItem}>
          <Plus className="mr-2 h-4 w-4" />
          {t("items.addItem")}
        </HeaderButton>
      </Header>

      {error && (
        <Card className="border-destructive/50 bg-destructive/10">
          <CardContent className="p-4">
            <div className="flex justify-between items-center">
              <p className="text-destructive">{error}</p>
              <button
                type="button"
                onClick={clearError}
                className="text-destructive px-2"
                aria-label={t("common.close")}
              >
                ×
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      <StatsGrid>
        <StatsCard
          title={t("items.totalItems")}
          value={totalItems.toString()}
          icon={Package}
          color="text-primary"
          bgColor="bg-primary/10"
        />
        <StatsCard
          title={t("items.lowStock")}
          value={lowStockCount.toString()}
          icon={AlertTriangle}
          color="text-amber-500"
          bgColor="bg-amber-500/10"
        />
        <StatsCard
          title={t("items.outOfStock")}
          value={outOfStockCount.toString()}
          icon={PackageX}
          color="text-destructive"
          bgColor="bg-destructive/10"
        />
      </StatsGrid>

      <p className="-mt-2 text-xs text-muted-foreground">
        {t("items.onThisPage")}
      </p>

      <Card>
        <CardHeader>
          <SearchSorts
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            onSearch={handleSearch}
            searchType={searchType}
            searchTypeOptions={[
              { value: "name", label: t("items.itemName") },
              { value: "brand", label: t("items.brand") },
              { value: "type", label: t("items.type") },
            ]}
            onSearchTypeChange={(value) =>
              setSearchType(value as "name" | "brand" | "type")
            }
            showSearchType={true}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortByChange={(value) => setSortBy(value as ItemSortBy | "")}
            onSortOrderChange={setSortOrder}
            sortOptions={[
              { value: "name", label: t("items.itemName") },
              { value: "price", label: t("items.price") },
              { value: "stockQuantity", label: t("items.stockQuantity") },
              { value: "updatedAt", label: t("common.updatedAt") },
            ]}
            filterValue={sellableFilter}
            filterOptions={[
              { value: "ALL", label: t("common.all") },
              { value: "SELLABLE", label: t("items.sellable") },
              { value: "NOT_SELLABLE", label: t("items.notSellable") },
            ]}
            onFilterChange={(value) =>
              handleSellableFilter(
                value as "ALL" | "SELLABLE" | "NOT_SELLABLE"
              )
            }
            onRefresh={loadItemsData}
            onExport={handleExport}
            isLoading={isLoading}
            showRefresh={true}
            showExport={true}
            exportDisabled={isExportDisabled}
            filterIndicators={filterIndicators.getFilters()}
            onClearAllFilters={handleClearAllFilters}
          />
        </CardHeader>

        <CardContent>
          {isLoading && items.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <CarPartsLoader size="md" text={t("items.loadingItems")} />
            </div>
          ) : (
            <DataTable
              data={sortedItems}
              columns={getItemColumns({
                getStockStatusVariant,
                getStockStatusLabel,
                formatCurrency,
                formatDate,
                t,
              })}
              actions={getItemActions({
                onViewItem: handleViewItem,
                onEditItem: handleEditItem,
                onDeleteItem: (itemId) => setShowDeleteConfirm(itemId),
                t,
              })}
              isLoading={isLoading}
              loadingText={t("items.loadingItems")}
              emptyText={t("items.noItemsFound")}
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
            />
          )}
        </CardContent>
      </Card>

      {/* Create / edit item */}
      <ItemModal
        item={editingItem}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
        isLoading={isLoading}
        variant={modalVariant}
        parentOptions={parentOptions}
      />

      {/* Item details + bill of materials + serialized units */}
      <ItemModal
        item={selectedItem}
        isOpen={isViewModalOpen}
        onClose={() => {
          setIsViewModalOpen(false);
          clearSelectedItem();
        }}
        isLoading={isLoading}
        variant="view"
        components={components}
        availability={availability}
        componentOptions={componentOptions}
        onAddComponent={handleAddComponent}
        onRemoveComponent={handleRemoveComponent}
        units={units}
        onRegisterUnits={handleRegisterUnits}
        onInstallUnit={handleInstallUnit}
        onDetachUnit={handleDetachUnit}
        onScrapUnit={handleScrapUnit}
      />

      {/* Delete confirmation */}
      <ConfirmModal
        isOpen={showDeleteConfirm !== null}
        onClose={() => setShowDeleteConfirm(null)}
        title={t("items.confirmDelete")}
        message={t("items.confirmDeleteMessage")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        variant="destructive"
        isLoading={isLoading}
        onConfirm={() =>
          showDeleteConfirm !== null && handleDeleteItem(showDeleteConfirm)
        }
      />
    </div>
  );
}
