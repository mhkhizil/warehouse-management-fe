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

/**
 * Contract for the Items data source.
 * One method per backend route of `items.controller.ts` and `item-units.controller.ts`.
 */
export interface IItemRepository {
  /** POST /items */
  createItem(itemData: CreateItemDTO): Promise<Item>;

  /** GET /items (paginated + filters) */
  getItems(filter?: ItemFilterDTO): Promise<ItemListResponseDTO>;

  /** GET /items/all */
  getAllItems(): Promise<Item[]>;

  /** GET /items/:id */
  getItemById(id: number): Promise<Item>;

  /** GET /items/name/:name */
  getItemByName(name: string): Promise<Item>;

  /** GET /items/:id/sub-items */
  getSubItems(parentItemId: number): Promise<Item[]>;

  /** PUT /items/:id */
  updateItem(id: number, itemData: UpdateItemDTO): Promise<Item>;

  /** DELETE /items/:id */
  deleteItem(id: number): Promise<boolean>;

  /** GET /items/:id/components */
  getComponents(itemId: number): Promise<ItemComponent[]>;

  /** POST /items/:id/components */
  addComponent(
    itemId: number,
    component: AddItemComponentDTO
  ): Promise<ItemComponent>;

  /** DELETE /items/:id/components/:componentItemId */
  removeComponent(itemId: number, componentItemId: number): Promise<boolean>;

  /** GET /items/:id/availability */
  getAvailability(itemId: number): Promise<ItemAvailability>;

  /* Serialized units (SERIAL tracking mode) — item-units.controller.ts */

  /** GET /items/:id/units?status= */
  getUnits(itemId: number, status?: ItemUnitStatus): Promise<ItemUnit[]>;

  /** POST /items/:id/units */
  createUnits(itemId: number, serials: string[]): Promise<ItemUnit[]>;

  /** GET /item-units/:id */
  getUnitById(unitId: number): Promise<ItemUnit>;

  /** POST /item-units/:id/install */
  installUnit(unitId: number, parentUnitId: number): Promise<ItemUnit>;

  /** POST /item-units/:id/detach */
  detachUnit(unitId: number): Promise<ItemUnit>;

  /** POST /item-units/:id/scrap */
  scrapUnit(unitId: number, reason?: string): Promise<ItemUnit>;
}
