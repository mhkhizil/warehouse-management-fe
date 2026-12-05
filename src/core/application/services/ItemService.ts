import { Item } from "../../domain/entities/Item";
import { IItemRepository } from "../../domain/repositories/IItemRepository";
import { IItemService } from "../../domain/services/IItemService";
import {
  AddItemComponentDTO,
  CreateItemDTO,
  ItemAvailability,
  ItemComponent,
  ItemFilterDTO,
  ItemListResponseDTO,
  ItemTrackingModes,
  ItemUnit,
  ItemUnitStatus,
  UpdateItemDTO,
} from "../dtos/ItemDTO";

/**
 * Items application service.
 * Validates input before hitting the API and keeps the API error messages intact.
 */
export class ItemService implements IItemService {
  constructor(private itemRepository: IItemRepository) {}

  async createItem(itemData: CreateItemDTO): Promise<Item> {
    if (!itemData.name || !itemData.name.trim()) {
      throw new Error("Item name is required");
    }

    if (itemData.price === undefined || itemData.price === null) {
      throw new Error("Item price is required");
    }

    if (Number(itemData.price) <= 0) {
      throw new Error("Item price must be greater than zero");
    }

    if (itemData.initialQuantity !== undefined && itemData.initialQuantity <= 0) {
      throw new Error("Initial quantity must be greater than zero");
    }

    if (
      itemData.trackingMode &&
      !ItemTrackingModes.includes(itemData.trackingMode)
    ) {
      throw new Error("Invalid tracking mode. Must be QUANTITY or SERIAL");
    }

    try {
      return await this.itemRepository.createItem({
        ...itemData,
        name: itemData.name.trim(),
        brand: itemData.brand?.trim() || undefined,
        type: itemData.type?.trim() || undefined,
        remarks: itemData.remarks?.trim() || undefined,
        // The API accepts max 2 decimal places for the price
        price: Math.round(Number(itemData.price) * 100) / 100,
      });
    } catch (error) {
      throw this.toError(error, "Failed to create item");
    }
  }

  async getItems(filter?: ItemFilterDTO): Promise<ItemListResponseDTO> {
    if (filter?.take !== undefined && filter.take <= 0) {
      throw new Error("Invalid pagination parameters");
    }

    if (filter?.skip !== undefined && filter.skip < 0) {
      throw new Error("Invalid pagination parameters");
    }

    try {
      return await this.itemRepository.getItems(filter);
    } catch (error) {
      throw this.toError(error, "Failed to load items");
    }
  }

  async getAllItems(): Promise<Item[]> {
    try {
      return await this.itemRepository.getAllItems();
    } catch (error) {
      throw this.toError(error, "Failed to load items");
    }
  }

  async getItemById(id: number): Promise<Item> {
    if (!id) {
      throw new Error("Item ID is required");
    }

    try {
      return await this.itemRepository.getItemById(id);
    } catch (error) {
      throw this.toError(error, "Failed to load item");
    }
  }

  async getItemByName(name: string): Promise<Item> {
    if (!name || !name.trim()) {
      throw new Error("Item name is required");
    }

    try {
      return await this.itemRepository.getItemByName(name.trim());
    } catch (error) {
      throw this.toError(error, "Failed to load item");
    }
  }

  async getSubItems(parentItemId: number): Promise<Item[]> {
    if (!parentItemId) {
      throw new Error("Parent item ID is required");
    }

    try {
      return await this.itemRepository.getSubItems(parentItemId);
    } catch (error) {
      throw this.toError(error, "Failed to load sub-items");
    }
  }

  async updateItem(id: number, itemData: UpdateItemDTO): Promise<Item> {
    if (!id) {
      throw new Error("Item ID is required");
    }

    if (itemData.price !== undefined && Number(itemData.price) <= 0) {
      throw new Error("Item price must be greater than zero");
    }

    if (itemData.name !== undefined && !itemData.name.trim()) {
      throw new Error("Item name cannot be empty");
    }

    if (itemData.stockQuantity !== undefined && itemData.stockQuantity <= 0) {
      throw new Error("Stock quantity must be greater than zero");
    }

    try {
      return await this.itemRepository.updateItem(id, {
        ...itemData,
        name: itemData.name?.trim(),
        brand: itemData.brand?.trim(),
        type: itemData.type?.trim(),
        remarks: itemData.remarks?.trim(),
        price:
          itemData.price !== undefined
            ? Math.round(Number(itemData.price) * 100) / 100
            : undefined,
      });
    } catch (error) {
      throw this.toError(error, "Failed to update item");
    }
  }

  async deleteItem(id: number): Promise<boolean> {
    if (!id) {
      throw new Error("Item ID is required");
    }

    try {
      return await this.itemRepository.deleteItem(id);
    } catch (error) {
      throw this.toError(error, "Failed to delete item");
    }
  }

  async getComponents(itemId: number): Promise<ItemComponent[]> {
    if (!itemId) {
      throw new Error("Item ID is required");
    }

    try {
      return await this.itemRepository.getComponents(itemId);
    } catch (error) {
      throw this.toError(error, "Failed to load item components");
    }
  }

  async addComponent(
    itemId: number,
    component: AddItemComponentDTO
  ): Promise<ItemComponent> {
    if (!itemId) {
      throw new Error("Item ID is required");
    }

    if (!component?.componentItemId) {
      throw new Error("Component item is required");
    }

    if (component.componentItemId === itemId) {
      throw new Error("An item cannot be a component of itself");
    }

    if (component.quantity !== undefined && component.quantity < 1) {
      throw new Error("Component quantity must be at least 1");
    }

    try {
      return await this.itemRepository.addComponent(itemId, component);
    } catch (error) {
      throw this.toError(error, "Failed to add component");
    }
  }

  async removeComponent(
    itemId: number,
    componentItemId: number
  ): Promise<boolean> {
    if (!itemId || !componentItemId) {
      throw new Error("Item and component IDs are required");
    }

    try {
      return await this.itemRepository.removeComponent(itemId, componentItemId);
    } catch (error) {
      throw this.toError(error, "Failed to remove component");
    }
  }

  async getAvailability(itemId: number): Promise<ItemAvailability> {
    if (!itemId) {
      throw new Error("Item ID is required");
    }

    try {
      return await this.itemRepository.getAvailability(itemId);
    } catch (error) {
      throw this.toError(error, "Failed to load availability");
    }
  }

  async getUnits(itemId: number, status?: ItemUnitStatus): Promise<ItemUnit[]> {
    if (!itemId) {
      throw new Error("Item ID is required");
    }

    try {
      return await this.itemRepository.getUnits(itemId, status);
    } catch (error) {
      throw this.toError(error, "Failed to load serialized units");
    }
  }

  async createUnits(itemId: number, serials: string[]): Promise<ItemUnit[]> {
    if (!itemId) {
      throw new Error("Item ID is required");
    }

    const cleaned = Array.from(
      new Set(
        (serials || [])
          .map((serial) => serial.trim())
          .filter((serial) => serial.length > 0)
      )
    );

    if (cleaned.length === 0) {
      throw new Error("At least one serial number is required");
    }

    try {
      return await this.itemRepository.createUnits(itemId, cleaned);
    } catch (error) {
      throw this.toError(error, "Failed to register units");
    }
  }

  async getUnitById(unitId: number): Promise<ItemUnit> {
    if (!unitId) {
      throw new Error("Unit ID is required");
    }

    try {
      return await this.itemRepository.getUnitById(unitId);
    } catch (error) {
      throw this.toError(error, "Failed to load unit");
    }
  }

  async installUnit(unitId: number, parentUnitId: number): Promise<ItemUnit> {
    if (!unitId || !parentUnitId) {
      throw new Error("Unit and parent unit IDs are required");
    }

    if (unitId === parentUnitId) {
      throw new Error("A unit cannot be installed into itself");
    }

    try {
      return await this.itemRepository.installUnit(unitId, parentUnitId);
    } catch (error) {
      throw this.toError(error, "Failed to install unit");
    }
  }

  async detachUnit(unitId: number): Promise<ItemUnit> {
    if (!unitId) {
      throw new Error("Unit ID is required");
    }

    try {
      return await this.itemRepository.detachUnit(unitId);
    } catch (error) {
      throw this.toError(error, "Failed to detach unit");
    }
  }

  async scrapUnit(unitId: number, reason?: string): Promise<ItemUnit> {
    if (!unitId) {
      throw new Error("Unit ID is required");
    }

    if (reason && reason.length > 500) {
      throw new Error("Scrap reason cannot exceed 500 characters");
    }

    try {
      return await this.itemRepository.scrapUnit(
        unitId,
        reason?.trim() || undefined
      );
    } catch (error) {
      throw this.toError(error, "Failed to scrap unit");
    }
  }

  async searchItemsByName(
    name: string,
    take: number = 10,
    skip: number = 0
  ): Promise<ItemListResponseDTO> {
    if (!name.trim()) {
      throw new Error("Search name cannot be empty");
    }

    return this.getItems({ name: name.trim(), take, skip });
  }

  async searchItemsByBrand(
    brand: string,
    take: number = 10,
    skip: number = 0
  ): Promise<ItemListResponseDTO> {
    if (!brand.trim()) {
      throw new Error("Search brand cannot be empty");
    }

    return this.getItems({ brand: brand.trim(), take, skip });
  }

  async filterBySellable(
    isSellable: boolean,
    take: number = 10,
    skip: number = 0
  ): Promise<ItemListResponseDTO> {
    return this.getItems({ isSellable, take, skip });
  }

  private toError(error: unknown, fallback: string): Error {
    return new Error(
      error instanceof Error && error.message ? error.message : fallback,
      { cause: error }
    );
  }
}
