import { useState, useCallback } from "react";
import { Item } from "../../domain/entities/Item";
import { IItemService } from "../../domain/services/IItemService";
import {
  AddItemComponentDTO,
  CreateItemDTO,
  ItemAvailability,
  ItemComponent,
  ItemFilterDTO,
  ItemListResponseDTO,
  ItemUnit,
  ItemUnitStatus,
  UpdateItemDTO,
} from "../../application/dtos/ItemDTO";
import container from "../../infrastructure/di/container";

export interface UseItemManagementReturn {
  // State
  items: Item[];
  allItems: Item[];
  totalItems: number;
  selectedItem: Item | null;
  subItems: Item[];
  components: ItemComponent[];
  availability: ItemAvailability | null;
  units: ItemUnit[];
  isLoading: boolean;
  error: string | null;

  // Actions
  loadItems: (filter: ItemFilterDTO) => Promise<void>;
  loadAllItems: () => Promise<void>;
  loadItemById: (id: number) => Promise<void>;
  loadItemByName: (name: string) => Promise<void>;
  loadSubItems: (parentItemId: number) => Promise<void>;
  createItem: (itemData: CreateItemDTO) => Promise<Item>;
  updateItem: (id: number, itemData: UpdateItemDTO) => Promise<Item>;
  deleteItem: (id: number) => Promise<void>;
  loadComponents: (itemId: number) => Promise<void>;
  addComponent: (itemId: number, component: AddItemComponentDTO) => Promise<void>;
  removeComponent: (itemId: number, componentItemId: number) => Promise<void>;
  loadAvailability: (itemId: number) => Promise<void>;
  loadUnits: (itemId: number, status?: ItemUnitStatus) => Promise<void>;
  registerUnits: (itemId: number, serials: string[]) => Promise<ItemUnit[]>;
  installUnit: (unitId: number, parentUnitId: number) => Promise<void>;
  detachUnit: (unitId: number) => Promise<void>;
  scrapUnit: (unitId: number, reason?: string) => Promise<void>;
  searchItems: (name: string, take?: number, skip?: number) => Promise<void>;
  searchItemsByBrand: (brand: string, take?: number, skip?: number) => Promise<void>;
  filterBySellable: (isSellable: boolean, take?: number, skip?: number) => Promise<void>;
  clearError: () => void;
  clearSelectedItem: () => void;
}

/**
 * Items state + actions.
 * Note: `GET /items` has no sort parameters, so ordering of the current page is
 * handled by the page component (client-side), not by the API.
 */
export function useItemManagement(): UseItemManagementReturn {
  const [items, setItems] = useState<Item[]>([]);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [subItems, setSubItems] = useState<Item[]>([]);
  const [components, setComponents] = useState<ItemComponent[]>([]);
  const [availability, setAvailability] = useState<ItemAvailability | null>(null);
  const [units, setUnits] = useState<ItemUnit[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const itemService = container.resolve<IItemService>("itemService");

  const clearError = useCallback(() => setError(null), []);
  const clearSelectedItem = useCallback(() => {
    setSelectedItem(null);
    setSubItems([]);
    setComponents([]);
    setAvailability(null);
    setUnits([]);
  }, []);

  const toMessage = (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : fallback;

  const applyList = useCallback((result: ItemListResponseDTO) => {
    setItems(result.items);
    setTotalItems(result.total);
  }, []);

  const loadItems = useCallback(
    async (filter: ItemFilterDTO) => {
      try {
        setIsLoading(true);
        clearError();
        applyList(await itemService.getItems(filter));
      } catch (err) {
        setError(toMessage(err, "Failed to load items"));
      } finally {
        setIsLoading(false);
      }
    },
    [applyList, clearError, itemService]
  );

  const loadAllItems = useCallback(async () => {
    try {
      clearError();
      const result = await itemService.getAllItems();
      setAllItems(result);
    } catch (err) {
      setError(toMessage(err, "Failed to load items"));
    }
  }, [clearError, itemService]);

  const loadItemById = useCallback(
    async (id: number) => {
      try {
        setIsLoading(true);
        clearError();
        const item = await itemService.getItemById(id);
        setSelectedItem(item);
      } catch (err) {
        setError(toMessage(err, "Failed to load item"));
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const loadItemByName = useCallback(
    async (name: string) => {
      try {
        setIsLoading(true);
        clearError();
        const item = await itemService.getItemByName(name);
        setSelectedItem(item);
      } catch (err) {
        setError(toMessage(err, "Failed to load item"));
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const loadSubItems = useCallback(
    async (parentItemId: number) => {
      try {
        clearError();
        const result = await itemService.getSubItems(parentItemId);
        setSubItems(result);
      } catch (err) {
        setError(toMessage(err, "Failed to load sub-items"));
      }
    },
    [clearError, itemService]
  );

  const createItem = useCallback(
    async (itemData: CreateItemDTO): Promise<Item> => {
      try {
        setIsLoading(true);
        clearError();
        return await itemService.createItem(itemData);
      } catch (err) {
        setError(toMessage(err, "Failed to create item"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const updateItem = useCallback(
    async (id: number, itemData: UpdateItemDTO): Promise<Item> => {
      try {
        setIsLoading(true);
        clearError();
        const updated = await itemService.updateItem(id, itemData);
        setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
        setSelectedItem((prev) => (prev && prev.id === id ? updated : prev));
        return updated;
      } catch (err) {
        setError(toMessage(err, "Failed to update item"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const deleteItem = useCallback(
    async (id: number) => {
      try {
        setIsLoading(true);
        clearError();
        await itemService.deleteItem(id);
        setItems((prev) => prev.filter((item) => item.id !== id));
        setTotalItems((prev) => Math.max(prev - 1, 0));
        setSelectedItem((prev) => (prev && prev.id === id ? null : prev));
      } catch (err) {
        setError(toMessage(err, "Failed to delete item"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const loadComponents = useCallback(
    async (itemId: number) => {
      try {
        clearError();
        const result = await itemService.getComponents(itemId);
        setComponents(result);
      } catch (err) {
        setError(toMessage(err, "Failed to load item components"));
      }
    },
    [clearError, itemService]
  );

  const addComponent = useCallback(
    async (itemId: number, component: AddItemComponentDTO) => {
      try {
        setIsLoading(true);
        clearError();
        const created = await itemService.addComponent(itemId, component);
        setComponents((prev) => [...prev, created]);
        setAvailability(await itemService.getAvailability(itemId));
      } catch (err) {
        setError(toMessage(err, "Failed to add component"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const removeComponent = useCallback(
    async (itemId: number, componentItemId: number) => {
      try {
        setIsLoading(true);
        clearError();
        await itemService.removeComponent(itemId, componentItemId);
        setComponents((prev) =>
          prev.filter((row) => row.componentItemId !== componentItemId)
        );
        setAvailability(await itemService.getAvailability(itemId));
      } catch (err) {
        setError(toMessage(err, "Failed to remove component"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const loadAvailability = useCallback(
    async (itemId: number) => {
      try {
        clearError();
        setAvailability(await itemService.getAvailability(itemId));
      } catch (err) {
        setError(toMessage(err, "Failed to load availability"));
      }
    },
    [clearError, itemService]
  );

  const loadUnits = useCallback(
    async (itemId: number, status?: ItemUnitStatus) => {
      try {
        clearError();
        setUnits(await itemService.getUnits(itemId, status));
      } catch (err) {
        setError(toMessage(err, "Failed to load serialized units"));
      }
    },
    [clearError, itemService]
  );

  const registerUnits = useCallback(
    async (itemId: number, serials: string[]): Promise<ItemUnit[]> => {
      try {
        setIsLoading(true);
        clearError();
        const created = await itemService.createUnits(itemId, serials);
        setUnits((prev) => [...created, ...prev]);
        // Registering units increments the stock row -> refresh availability
        setAvailability(await itemService.getAvailability(itemId));
        return created;
      } catch (err) {
        setError(toMessage(err, "Failed to register units"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService]
  );

  const installUnit = useCallback(
    async (unitId: number, parentUnitId: number) => {
      try {
        setIsLoading(true);
        clearError();
        const updated = await itemService.installUnit(unitId, parentUnitId);
        setUnits((prev) =>
          prev.map((unit) => (unit.id === unitId ? updated : unit))
        );
        if (selectedItem) {
          setAvailability(await itemService.getAvailability(selectedItem.id));
        }
      } catch (err) {
        setError(toMessage(err, "Failed to install unit"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService, selectedItem]
  );

  const detachUnit = useCallback(
    async (unitId: number) => {
      try {
        setIsLoading(true);
        clearError();
        const updated = await itemService.detachUnit(unitId);
        setUnits((prev) =>
          prev.map((unit) => (unit.id === unitId ? updated : unit))
        );
        if (selectedItem) {
          setAvailability(await itemService.getAvailability(selectedItem.id));
        }
      } catch (err) {
        setError(toMessage(err, "Failed to detach unit"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService, selectedItem]
  );

  const scrapUnit = useCallback(
    async (unitId: number, reason?: string) => {
      try {
        setIsLoading(true);
        clearError();
        const updated = await itemService.scrapUnit(unitId, reason);
        setUnits((prev) =>
          prev.map((unit) => (unit.id === unitId ? updated : unit))
        );
        if (selectedItem) {
          setAvailability(await itemService.getAvailability(selectedItem.id));
        }
      } catch (err) {
        setError(toMessage(err, "Failed to scrap unit"));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [clearError, itemService, selectedItem]
  );

  const searchItems = useCallback(
    async (name: string, take: number = 10, skip: number = 0) => {
      try {
        setIsLoading(true);
        clearError();
        applyList(await itemService.searchItemsByName(name, take, skip));
      } catch (err) {
        setError(toMessage(err, "Failed to search items"));
      } finally {
        setIsLoading(false);
      }
    },
    [applyList, clearError, itemService]
  );

  const searchItemsByBrand = useCallback(
    async (brand: string, take: number = 10, skip: number = 0) => {
      try {
        setIsLoading(true);
        clearError();
        applyList(await itemService.searchItemsByBrand(brand, take, skip));
      } catch (err) {
        setError(toMessage(err, "Failed to search items"));
      } finally {
        setIsLoading(false);
      }
    },
    [applyList, clearError, itemService]
  );

  const filterBySellable = useCallback(
    async (isSellable: boolean, take: number = 10, skip: number = 0) => {
      try {
        setIsLoading(true);
        clearError();
        applyList(await itemService.filterBySellable(isSellable, take, skip));
      } catch (err) {
        setError(toMessage(err, "Failed to filter items"));
      } finally {
        setIsLoading(false);
      }
    },
    [applyList, clearError, itemService]
  );

  return {
    items,
    allItems,
    totalItems,
    selectedItem,
    subItems,
    components,
    availability,
    units,
    isLoading,
    error,
    loadItems,
    loadAllItems,
    loadItemById,
    loadItemByName,
    loadSubItems,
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
  };
}
