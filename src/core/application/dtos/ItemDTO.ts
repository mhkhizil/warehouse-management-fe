/**
 * Data Transfer Objects for the Items module.
 * Mirrors the backend contract in `application/dtos/item/*` (POST /items, GET /items, …).
 */
import { Item, ItemTrackingMode } from "../../domain/entities/Item";

/** Payload for `POST /items` (backend `CreateItemDto`). */
export interface CreateItemDTO {
  name: string;
  brand?: string;
  type?: string;
  price: number;
  isSellable?: boolean;
  remarks?: string;
  parentItemId?: number;
  initialQuantity?: number;
  refillAlert?: boolean;
  trackingMode?: ItemTrackingMode;
}

/** Payload for `PUT /items/:id` (backend `UpdateItemDto` — every field optional). */
export interface UpdateItemDTO extends Partial<CreateItemDTO> {
  /** Direct stock quantity update (backend `stockQuantity`). */
  stockQuantity?: number;
}

/** Query params for `GET /items` (backend pagination + item filters). */
export interface ItemFilterDTO {
  skip?: number;
  take?: number;
  name?: string;
  brand?: string;
  type?: string;
  isSellable?: boolean;
  parentItemId?: number;
  topLevelOnly?: boolean;
}

/** Paginated response of `GET /items` (backend `PaginatedResponseDto`). */
export interface ItemListResponseDTO {
  items: Item[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/** Payload for `POST /items/:id/components` (backend `AddItemComponentDto`). */
export interface AddItemComponentDTO {
  componentItemId: number;
  quantity?: number;
  isOptional?: boolean;
  sortOrder?: number;
}

/** Bill of materials line (`GET /items/:id/components`). */
export interface ItemComponent {
  id: number;
  parentItemId: number;
  componentItemId: number;
  componentName: string;
  quantity: number;
  isOptional: boolean;
  sortOrder: number;
  /** Current stock quantity of the component item. */
  onHand: number;
}

/** One bill-of-materials line of `GET /items/:id/availability`. */
export interface ItemAvailabilityComponent {
  componentItemId: number;
  name: string;
  requiredPerUnit: number;
  isOptional: boolean;
  onHand: number;
  buildable: number;
}

/** Response of `GET /items/:id/availability`. */
export interface ItemAvailability {
  parentItemId: number;
  trackingMode: ItemTrackingMode;
  onHand: number;
  inStockUnits: number;
  drift: number;
  buildableFromParts: number;
  effectiveAvailable: number;
  components: ItemAvailabilityComponent[];
}

export const ItemTrackingModes: readonly ItemTrackingMode[] = [
  "QUANTITY",
  "SERIAL",
] as const;

/** Lifecycle of a serialized unit (`ItemUnitStatus` in the backend). */
export type ItemUnitStatus =
  | "IN_STOCK"
  | "INSTALLED"
  | "SOLD"
  | "RETURNED"
  | "SCRAPPED";

export const ItemUnitStatuses: readonly ItemUnitStatus[] = [
  "IN_STOCK",
  "INSTALLED",
  "SOLD",
  "RETURNED",
  "SCRAPPED",
] as const;

/** One physical, serialized unit of a SERIAL-tracked item. */
export interface ItemUnit {
  id: number;
  itemId: number;
  serialNumber: string;
  status: ItemUnitStatus;
  parentUnitId: number | null;
  soldTransactionItemId: number | null;
  remarks: string | null;
  createdAt: string;
}

/** Payload for `POST /items/:id/units`. */
export interface CreateItemUnitsDTO {
  serials: string[];
}

/** Payload for `POST /item-units/:id/install`. */
export interface InstallUnitDTO {
  parentUnitId: number;
}

/** Payload for `POST /item-units/:id/scrap`. */
export interface ScrapUnitDTO {
  reason?: string;
}

/**
 * Maps raw API payloads to domain entities / list responses.
 */
export class ItemDTOMapper {
  static toDomain(data: Record<string, unknown>): Item {
    return new Item(data);
  }

  static toDomainList(data: Record<string, unknown>[]): Item[] {
    return data.map((item) => new Item(item));
  }

  static toListResponseDTO(
    items: Item[],
    total: number,
    page: number,
    limit: number,
    totalPages?: number,
    hasNextPage?: boolean,
    hasPrevPage?: boolean
  ): ItemListResponseDTO {
    const resolvedTotalPages =
      totalPages ?? (limit > 0 ? Math.ceil(total / limit) : 0);

    return {
      items,
      total,
      page,
      limit,
      totalPages: resolvedTotalPages,
      hasNextPage: hasNextPage ?? page < resolvedTotalPages - 1,
      hasPrevPage: hasPrevPage ?? page > 0,
    };
  }

  static componentToDomain(data: Record<string, unknown>): ItemComponent {
    const componentItem = (data.componentItem ?? {}) as Record<string, unknown>;

    return {
      id: Number(data.id ?? 0),
      parentItemId: Number(data.parentItemId ?? 0),
      componentItemId: Number(data.componentItemId ?? componentItem.id ?? 0),
      componentName: String(componentItem.name ?? ""),
      quantity: Number(data.quantity ?? 1),
      isOptional: Boolean(data.isOptional),
      sortOrder: Number(data.sortOrder ?? 0),
      onHand: Number(data.onHand ?? 0),
    };
  }

  static availabilityToDomain(data: Record<string, unknown>): ItemAvailability {
    const components = Array.isArray(data.components) ? data.components : [];

    return {
      parentItemId: Number(data.parentItemId ?? 0),
      trackingMode: (data.trackingMode as ItemTrackingMode) ?? "QUANTITY",
      onHand: Number(data.onHand ?? 0),
      inStockUnits: Number(data.inStockUnits ?? 0),
      drift: Number(data.drift ?? 0),
      buildableFromParts: Number(data.buildableFromParts ?? 0),
      effectiveAvailable: Number(data.effectiveAvailable ?? 0),
      components: components.map((component) => {
        const row = component as Record<string, unknown>;
        return {
          componentItemId: Number(row.componentItemId ?? 0),
          name: String(row.name ?? ""),
          requiredPerUnit: Number(row.requiredPerUnit ?? 0),
          isOptional: Boolean(row.isOptional),
          onHand: Number(row.onHand ?? 0),
          buildable: Number(row.buildable ?? 0),
        };
      }),
    };
  }

  static unitToDomain(data: Record<string, unknown>): ItemUnit {
    return {
      id: Number(data.id ?? 0),
      itemId: Number(data.itemId ?? 0),
      serialNumber: String(data.serialNumber ?? ""),
      status: (data.status as ItemUnitStatus) ?? "IN_STOCK",
      parentUnitId:
        data.parentUnitId !== undefined && data.parentUnitId !== null
          ? Number(data.parentUnitId)
          : null,
      soldTransactionItemId:
        data.soldTransactionItemId !== undefined &&
        data.soldTransactionItemId !== null
          ? Number(data.soldTransactionItemId)
          : null,
      remarks:
        data.remarks !== undefined && data.remarks !== null
          ? String(data.remarks)
          : null,
      createdAt: String(data.createdAt ?? new Date().toISOString()),
    };
  }

  static unitListToDomain(data: Record<string, unknown>[]): ItemUnit[] {
    return data.map((row) => this.unitToDomain(row));
  }
}
