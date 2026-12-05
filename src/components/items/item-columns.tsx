import { Badge } from "@/components/ui/badge";
import { Item, ItemStockStatus } from "@/core/domain/entities/Item";
import { Column } from "@/components/reassembledComps/data-table";

interface ItemColumnsProps {
  getStockStatusVariant: (
    status: ItemStockStatus
  ) => "success" | "warning" | "destructive" | "secondary";
  getStockStatusLabel: (status: ItemStockStatus) => string;
  formatCurrency: (value: number | undefined) => string;
  formatDate: (date: string | Date | undefined) => string;
  t: (key: string) => string;
}

export const getItemColumns = ({
  getStockStatusVariant,
  getStockStatusLabel,
  formatCurrency,
  formatDate,
  t,
}: ItemColumnsProps): Column<Item>[] => [
  {
    key: "name",
    header: t("items.itemName"),
    sortable: true,
    render: (item) => (
      <div className="flex flex-col">
        <span className="font-medium">{item.name}</span>
        <span className="text-xs text-muted-foreground">
          {[item.brand, item.type].filter(Boolean).join(" • ") || t("items.noBrand")}
        </span>
      </div>
    ),
  },
  {
    key: "price",
    header: t("items.price"),
    sortable: true,
    render: (item) => (
      <span className="font-medium">{formatCurrency(item.price)}</span>
    ),
  },
  {
    key: "stockQuantity",
    header: t("items.stockQuantity"),
    sortable: true,
    render: (item) => (
      <span className="tabular-nums">{item.stockQuantity}</span>
    ),
  },
  {
    key: "stockStatus",
    header: t("items.stockStatus"),
    render: (item) => {
      const status = item.getStockStatus();
      return (
        <Badge variant={getStockStatusVariant(status)}>
          {getStockStatusLabel(status)}
        </Badge>
      );
    },
  },
  {
    key: "isSellable",
    header: t("items.sellable"),
    render: (item) => (
      <Badge variant={item.isSellable ? "success" : "secondary"}>
        {item.isSellable ? t("items.sellable") : t("items.notSellable")}
      </Badge>
    ),
  },
  {
    key: "updatedAt",
    header: t("common.updatedAt"),
    sortable: true,
    render: (item) => (
      <span className="text-muted-foreground">
        {formatDate(item.updatedAt)}
      </span>
    ),
  },
];
