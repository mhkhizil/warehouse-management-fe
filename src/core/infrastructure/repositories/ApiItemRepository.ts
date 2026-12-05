import axios from "axios";
import { Item } from "../../domain/entities/Item";
import { IItemRepository } from "../../domain/repositories/IItemRepository";
import { HttpClient } from "../api/HttpClient";
import { API_ENDPOINTS } from "../api/constants";
import {
  AddItemComponentDTO,
  CreateItemDTO,
  ItemAvailability,
  ItemComponent,
  ItemDTOMapper,
  ItemFilterDTO,
  ItemListResponseDTO,
  ItemUnit,
  ItemUnitStatus,
  UpdateItemDTO,
} from "../../application/dtos/ItemDTO";

/**
 * Items API responses use the backend `ApiResponseDto` envelope
 * (`{ success, message, data, error?, timestamp }`) instead of the
 * `{ message, code, data }` envelope used by most other modules.
 * Both shapes are accepted so a backend change cannot silently break the page.
 */
interface ApiItemEnvelope<T> {
  success?: boolean;
  code?: number;
  message?: string;
  error?: string;
  data?: T;
}

interface ApiPaginatedItems {
  data?: Record<string, unknown>[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
}

export class ApiItemRepository implements IItemRepository {
  constructor(private httpClient: HttpClient) {}

  async createItem(itemData: CreateItemDTO): Promise<Item> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.CREATE, itemData);

      return ItemDTOMapper.toDomain(
        this.unwrap(response, "Failed to create item")
      );
    } catch (error) {
      throw this.toError(error, "Failed to create item");
    }
  }

  async getItems(filter?: ItemFilterDTO): Promise<ItemListResponseDTO> {
    try {
      const skip = filter?.skip ?? 0;
      const take = filter?.take ?? 10;
      const params: Record<string, string | number | boolean> = { skip, take };

      if (filter?.name) params.name = filter.name;
      if (filter?.brand) params.brand = filter.brand;
      if (filter?.type) params.type = filter.type;
      if (filter?.isSellable !== undefined)
        params.isSellable = filter.isSellable;
      if (filter?.parentItemId !== undefined)
        params.parentItemId = filter.parentItemId;
      if (filter?.topLevelOnly !== undefined)
        params.topLevelOnly = filter.topLevelOnly;

      const response = await this.httpClient.get<
        ApiItemEnvelope<ApiPaginatedItems>
      >(API_ENDPOINTS.ITEMS.GET_LIST, { params });

      const payload = this.unwrap(response, "Failed to load items");
      const rows = Array.isArray(payload?.data) ? payload.data : [];

      return ItemDTOMapper.toListResponseDTO(
        ItemDTOMapper.toDomainList(rows),
        Number(payload?.total ?? rows.length),
        Number(payload?.page ?? Math.floor(skip / take)),
        Number(payload?.limit ?? take),
        payload?.totalPages,
        payload?.hasNextPage,
        payload?.hasPrevPage
      );
    } catch (error) {
      throw this.toError(error, "Failed to load items");
    }
  }

  async getAllItems(): Promise<Item[]> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>[]>
      >(API_ENDPOINTS.ITEMS.GET_ALL);

      const rows = this.unwrap(response, "Failed to load items");
      return ItemDTOMapper.toDomainList(Array.isArray(rows) ? rows : []);
    } catch (error) {
      throw this.toError(error, "Failed to load items");
    }
  }

  async getItemById(id: number): Promise<Item> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.GET_BY_ID(String(id)));

      return ItemDTOMapper.toDomain(this.unwrap(response, "Failed to load item"));
    } catch (error) {
      throw this.toError(error, "Failed to load item");
    }
  }

  async getItemByName(name: string): Promise<Item> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.GET_BY_NAME(encodeURIComponent(name)));

      return ItemDTOMapper.toDomain(this.unwrap(response, "Failed to load item"));
    } catch (error) {
      throw this.toError(error, "Failed to load item");
    }
  }

  async getSubItems(parentItemId: number): Promise<Item[]> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>[]>
      >(API_ENDPOINTS.ITEMS.GET_SUB_ITEMS(String(parentItemId)));

      const rows = this.unwrap(response, "Failed to load sub-items");
      return ItemDTOMapper.toDomainList(Array.isArray(rows) ? rows : []);
    } catch (error) {
      throw this.toError(error, "Failed to load sub-items");
    }
  }

  async updateItem(id: number, itemData: UpdateItemDTO): Promise<Item> {
    try {
      const response = await this.httpClient.put<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.UPDATE(String(id)), itemData);

      return ItemDTOMapper.toDomain(
        this.unwrap(response, "Failed to update item")
      );
    } catch (error) {
      throw this.toError(error, "Failed to update item");
    }
  }

  async deleteItem(id: number): Promise<boolean> {
    try {
      const response = await this.httpClient.delete<ApiItemEnvelope<boolean>>(
        API_ENDPOINTS.ITEMS.DELETE(String(id))
      );

      return this.unwrap(response, "Failed to delete item") !== false;
    } catch (error) {
      throw this.toError(error, "Failed to delete item");
    }
  }

  async getComponents(itemId: number): Promise<ItemComponent[]> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>[]>
      >(API_ENDPOINTS.ITEMS.GET_COMPONENTS(String(itemId)));

      const rows = this.unwrap(response, "Failed to load item components");

      return Array.isArray(rows)
        ? rows.map((row) => ItemDTOMapper.componentToDomain(row))
        : [];
    } catch (error) {
      throw this.toError(error, "Failed to load item components");
    }
  }

  async addComponent(
    itemId: number,
    component: AddItemComponentDTO
  ): Promise<ItemComponent> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.ADD_COMPONENT(String(itemId)), {
        componentItemId: component.componentItemId,
        quantity: component.quantity ?? 1,
        isOptional: component.isOptional ?? false,
        sortOrder: component.sortOrder ?? 0,
      });

      return ItemDTOMapper.componentToDomain(
        this.unwrap(response, "Failed to add component")
      );
    } catch (error) {
      throw this.toError(error, "Failed to add component");
    }
  }

  async removeComponent(
    itemId: number,
    componentItemId: number
  ): Promise<boolean> {
    try {
      const response = await this.httpClient.delete<ApiItemEnvelope<boolean>>(
        API_ENDPOINTS.ITEMS.REMOVE_COMPONENT(
          String(itemId),
          String(componentItemId)
        )
      );

      return this.unwrap(response, "Failed to remove component") !== false;
    } catch (error) {
      throw this.toError(error, "Failed to remove component");
    }
  }

  async getAvailability(itemId: number): Promise<ItemAvailability> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.GET_AVAILABILITY(String(itemId)));

      return ItemDTOMapper.availabilityToDomain(
        this.unwrap(response, "Failed to load availability")
      );
    } catch (error) {
      throw this.toError(error, "Failed to load availability");
    }
  }

  async getUnits(itemId: number, status?: ItemUnitStatus): Promise<ItemUnit[]> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>[]>
      >(API_ENDPOINTS.ITEMS.GET_UNITS(String(itemId)), {
        params: status ? { status } : undefined,
      });

      const rows = this.unwrap(response, "Failed to load serialized units");
      return ItemDTOMapper.unitListToDomain(Array.isArray(rows) ? rows : []);
    } catch (error) {
      throw this.toError(error, "Failed to load serialized units");
    }
  }

  async createUnits(itemId: number, serials: string[]): Promise<ItemUnit[]> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>[]>
      >(API_ENDPOINTS.ITEMS.CREATE_UNITS(String(itemId)), { serials });

      const rows = this.unwrap(response, "Failed to register units");
      return ItemDTOMapper.unitListToDomain(Array.isArray(rows) ? rows : []);
    } catch (error) {
      throw this.toError(error, "Failed to register units");
    }
  }

  async getUnitById(unitId: number): Promise<ItemUnit> {
    try {
      const response = await this.httpClient.get<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.GET_UNIT_BY_ID(String(unitId)));

      return ItemDTOMapper.unitToDomain(
        this.unwrap(response, "Failed to load unit")
      );
    } catch (error) {
      throw this.toError(error, "Failed to load unit");
    }
  }

  async installUnit(unitId: number, parentUnitId: number): Promise<ItemUnit> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.INSTALL_UNIT(String(unitId)), { parentUnitId });

      return ItemDTOMapper.unitToDomain(
        this.unwrap(response, "Failed to install unit")
      );
    } catch (error) {
      throw this.toError(error, "Failed to install unit");
    }
  }

  async detachUnit(unitId: number): Promise<ItemUnit> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.DETACH_UNIT(String(unitId)), {});

      return ItemDTOMapper.unitToDomain(
        this.unwrap(response, "Failed to detach unit")
      );
    } catch (error) {
      throw this.toError(error, "Failed to detach unit");
    }
  }

  async scrapUnit(unitId: number, reason?: string): Promise<ItemUnit> {
    try {
      const response = await this.httpClient.post<
        ApiItemEnvelope<Record<string, unknown>>
      >(API_ENDPOINTS.ITEMS.SCRAP_UNIT(String(unitId)), {
        ...(reason ? { reason } : {}),
      });

      return ItemDTOMapper.unitToDomain(
        this.unwrap(response, "Failed to scrap unit")
      );
    } catch (error) {
      throw this.toError(error, "Failed to scrap unit");
    }
  }

  /**
   * Unwraps either API envelope and throws the API message on failure.
   */
  private unwrap<T>(response: ApiItemEnvelope<T>, fallback: string): T {
    const isFailure =
      response?.success === false ||
      (response?.code !== undefined && response.code >= 400);

    if (isFailure) {
      throw new Error(response.message || response.error || fallback);
    }

    if (response?.data === undefined || response.data === null) {
      throw new Error(response?.message || fallback);
    }

    return response.data;
  }

  /**
   * Normalises any thrown value to an Error carrying the API message.
   */
  private toError(error: unknown, fallback: string): Error {
    if (error instanceof Error && error.message) {
      return new Error(error.message, { cause: error });
    }

    const apiMessage = axios.isAxiosError<{ message?: string | string[] }>(error)
      ? error.response?.data?.message
      : undefined;

    if (Array.isArray(apiMessage) && apiMessage.length > 0) {
      return new Error(apiMessage.join(", "), { cause: error });
    }

    if (typeof apiMessage === "string" && apiMessage.trim()) {
      return new Error(apiMessage, { cause: error });
    }

    return new Error(fallback, { cause: error });
  }
}
