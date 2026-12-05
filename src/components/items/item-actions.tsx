import { Eye, Edit, Trash2 } from "lucide-react";
import { Item } from "@/core/domain/entities/Item";
import { Action } from "@/components/reassembledComps/data-table";

interface ItemActionsProps {
  onViewItem: (item: Item) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (itemId: number) => void;
  t: (key: string) => string;
}

export const getItemActions = ({
  onViewItem,
  onEditItem,
  onDeleteItem,
  t,
}: ItemActionsProps): Action<Item>[] => [
  {
    label: t("common.view"),
    icon: Eye,
    onClick: (item) => onViewItem(item),
  },
  {
    label: t("common.edit"),
    icon: Edit,
    onClick: (item) => onEditItem(item),
  },
  {
    label: t("common.delete"),
    icon: Trash2,
    onClick: (item) => onDeleteItem(item.id),
    variant: "destructive",
    /**
     * The backend refuses to delete an item while it still has sub-items
     * (`DeleteItemUseCase`), so the action is disabled for those rows.
     */
    disabled: (item) => item.hasSubItems(),
  },
];
