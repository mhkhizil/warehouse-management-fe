import { Item } from "../entities/Item";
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

export type ItemSortBy =
  | "name"
  | "brand"
  | "type"
  | "price"
  | "createdAt"
  | "updatedAt";

export type ItemSortOrder = "asc" | "desc";

/**
 * Business operations for the Items module.
 */
export interface IItemService {
  createItem(itemData: CreateItemDTO): Promise<Item>;

  getItems(filter?: ItemFilterDTO): Promise<ItemListResponseDTO>;

  getAllItems(): Promise<Item[]>;

  getItemById(id: number): Promise<Item>;

  getItemByName(name: string): Promise<Item>;

  getSubItems(parentItemId: number): Promise<Item[]>;

  updateItem(id: number, itemData: UpdateItemDTO): Promise<Item>;

  deleteItem(id: number): Promise<boolean>;

  getComponents(itemId: number): Promise<ItemComponent[]>;

  addComponent(
    itemId: number,
    component: AddItemComponentDTO
  ): Promise<ItemComponent>;

  removeComponent(itemId: number, componentItemId: number): Promise<boolean>;

  getAvailability(itemId: number): Promise<ItemAvailability>;

  /* Serialized units */

  getUnits(itemId: number, status?: ItemUnitStatus): Promise<ItemUnit[]>;

  createUnits(itemId: number, serials: string[]): Promise<ItemUnit[]>;

  getUnitById(unitId: number): Promise<ItemUnit>;

  installUnit(unitId: number, parentUnitId: number): Promise<ItemUnit>;

  detachUnit(unitId: number): Promise<ItemUnit>;

  scrapUnit(unitId: number, reason?: string): Promise<ItemUnit>;

  /* Composed helpers (no dedicated backend route) */

  searchItemsByName(
    name: string,
    take?: number,
    skip?: number
  ): Promise<ItemListResponseDTO>;

  searchItemsByBrand(
    brand: string,
    take?: number,
    skip?: number
  ): Promise<ItemListResponseDTO>;

  filterBySellable(
    isSellable: boolean,
    take?: number,
    skip?: number
  ): Promise<ItemListResponseDTO>;
}
