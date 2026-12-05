/**
 * Item entity — a warehouse product that can be sold, assembled or broken into sub-items.
 * Mirrors the backend `ItemResponseDto` (GET /items).
 */
export type ItemTrackingMode = "QUANTITY" | "SERIAL";

export type ItemStockStatus =
  | "IN_STOCK"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "UNTRACKED";

/** Default threshold below which an item is considered "low stock". */
export const LOW_STOCK_THRESHOLD = 10;

export interface ItemStockData {
  id?: number;
  itemId?: number;
  quantity?: number;
  lastRefilled?: string | null;
  refillAlert?: boolean;
}

export interface ItemData {
  id: number;
  name: string;
  brand?: string | null;
  type?: string | null;
  price: number;
  isSellable?: boolean;
  remarks?: string | null;
  parentItemId?: number | null;
  /** `${QUANTITY}` (aggregate) or `SERIAL` (one row per physical unit). */
  trackingMode?: ItemTrackingMode;
  createdAt?: string;
  updatedAt?: string;
  stock?: ItemStockData[];
  subItems?: Partial<ItemData>[];
}

export class Item {
  public id: number;
  public name: string;
  public brand: string;
  public type: string;
  public price: number;
  public isSellable: boolean;
  public remarks: string;
  public parentItemId: number | null;
  public trackingMode: ItemTrackingMode;
  public createdAt: string;
  public updatedAt: string;
  public stock: ItemStockData[];
  public subItems: Item[];

  // Index signature so the entity can be passed to generic table/export helpers
  [key: string]: unknown;

  constructor(data: ItemData | Partial<ItemData> | Record<string, unknown>) {
    if (!data) {
      throw new Error("Item data is required");
    }

    const raw = data as Record<string, unknown>;
    const pick = (key: string, fallback: unknown) =>
      raw[key] !== undefined && raw[key] !== null ? raw[key] : fallback;

    this.id = Number(pick("id", 0));
    this.name = String(pick("name", ""));
    this.brand = String(pick("brand", ""));
    this.type = String(pick("type", ""));
    this.price = Number(pick("price", 0));
    this.isSellable = Boolean(pick("isSellable", true));
    this.remarks = String(pick("remarks", ""));
    this.parentItemId =
      raw.parentItemId !== undefined && raw.parentItemId !== null
        ? Number(raw.parentItemId)
        : null;
    this.trackingMode = raw.trackingMode === "SERIAL" ? "SERIAL" : "QUANTITY";
    this.createdAt = String(pick("createdAt", new Date().toISOString()));
    this.updatedAt = String(pick("updatedAt", new Date().toISOString()));

    this.stock = Array.isArray(raw.stock)
      ? (raw.stock as ItemStockData[])
      : [];

    this.subItems = Array.isArray(raw.subItems)
      ? (raw.subItems as Partial<ItemData>[]).map((subItem) => new Item(subItem))
      : [];
  }

  /**
   * Quantity on hand (sum of the stock rows returned by the API).
   * The backend may return no stock row for items that were never stocked.
   */
  get stockQuantity(): number {
    if (!this.stock.length) return 0;
    return this.stock.reduce((total, row) => total + (row.quantity ?? 0), 0);
  }

  get refillAlert(): boolean {
    return this.stock.some((row) => row.refillAlert);
  }

  get lastRefilled(): string | null {
    const dates = this.stock
      .map((row) => row.lastRefilled)
      .filter((value): value is string => !!value)
      .map((value) => new Date(value).getTime());

    if (!dates.length) return null;
    return new Date(Math.max(...dates)).toISOString();
  }

  /**
   * Stock status derived from the on-hand quantity.
   * Items with a refill alert or without stock rows are treated as "untracked".
   */
  getStockStatus(threshold: number = LOW_STOCK_THRESHOLD): ItemStockStatus {
    if (!this.stock.length) return "UNTRACKED";

    const quantity = this.stockQuantity;
    if (quantity <= 0) return "OUT_OF_STOCK";
    if (quantity <= threshold || this.refillAlert) return "LOW_STOCK";
    return "IN_STOCK";
  }

  isSubItem(): boolean {
    return this.parentItemId !== null;
  }

  /** True when stock is tracked as individual serialized units. */
  isSerial(): boolean {
    return this.trackingMode === "SERIAL";
  }

  hasSubItems(): boolean {
    return this.subItems.length > 0;
  }

  isValid(): boolean {
    return !!this.id && !!this.name && this.price > 0;
  }
}
