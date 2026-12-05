import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Package, Wrench } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Item, ItemTrackingMode } from "@/core/domain/entities/Item";
import {
  ItemAvailability,
  ItemComponent,
  ItemUnit,
  ItemUnitStatus,
} from "@/core/application/dtos/ItemDTO";
import { Modal, FormModal } from "@/components/reassembledComps/modal";
import { Select as CustomSelect } from "@/components/reassembledComps/select";
import { useDateFormatter, useNumberFormatter } from "@/lib/i18n/formatters";

type ItemModalVariant = "view" | "create" | "edit";

/**
 * Raw form payload. Numbers stay strings while the user types and are converted
 * by the page before calling the service.
 */
export interface ItemFormValues {
  name: string;
  brand: string;
  type: string;
  price: string;
  isSellable: "true" | "false";
  trackingMode: ItemTrackingMode;
  initialQuantity: string;
  stockQuantity: string;
  refillAlert: "true" | "false";
  remarks: string;
  parentItemId: string;
}

interface ItemModalProps {
  item: Item | null;
  isOpen: boolean;
  onClose: () => void;
  variant: ItemModalVariant;
  onSave?: (values: ItemFormValues) => void;
  isLoading?: boolean;
  /** Options for the optional parent item select. */
  parentOptions?: readonly { value: string; label: string }[];
  /** Bill of materials of the item being viewed. */
  components?: ItemComponent[];
  availability?: ItemAvailability | null;
  componentOptions?: readonly { value: string; label: string }[];
  onAddComponent?: (componentItemId: number, quantity: number) => void;
  onRemoveComponent?: (componentItemId: number) => void;
  /** Serialized units of the item being viewed (SERIAL tracking mode only). */
  units?: ItemUnit[];
  onRegisterUnits?: (serials: string[]) => void;
  onInstallUnit?: (unitId: number, parentUnitId: number) => void;
  onDetachUnit?: (unitId: number) => void;
  onScrapUnit?: (unitId: number, reason?: string) => void;
}

const EMPTY_FORM: ItemFormValues = {
  name: "",
  brand: "",
  type: "",
  price: "",
  isSellable: "true",
  trackingMode: "QUANTITY",
  initialQuantity: "",
  stockQuantity: "",
  refillAlert: "false",
  remarks: "",
  parentItemId: "",
};

export const ItemModal: React.FC<ItemModalProps> = ({
  item,
  isOpen,
  onClose,
  variant,
  onSave,
  isLoading = false,
  parentOptions = [],
  components = [],
  availability = null,
  componentOptions = [],
  onAddComponent,
  onRemoveComponent,
  units = [],
  onRegisterUnits,
  onInstallUnit,
  onDetachUnit,
  onScrapUnit,
}) => {
  const { t } = useTranslation();
  const { formatDate } = useDateFormatter();
  const { formatCurrency } = useNumberFormatter();

  const [formData, setFormData] = useState<ItemFormValues>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [newComponentId, setNewComponentId] = useState<string>("");
  const [newComponentQuantity, setNewComponentQuantity] = useState<string>("1");
  const [newSerials, setNewSerials] = useState<string>("");
  const [parentUnitId, setParentUnitId] = useState<string>("");
  const [scrapReason, setScrapReason] = useState<string>("");

  useEffect(() => {
    setFormError(null);
    setNewComponentId("");
    setNewComponentQuantity("1");
    setNewSerials("");
    setParentUnitId("");
    setScrapReason("");

    if (item && (variant === "edit" || variant === "view")) {
      setFormData({
        name: item.name,
        brand: item.brand,
        type: item.type,
        price: String(item.price ?? ""),
        isSellable: item.isSellable ? "true" : "false",
        trackingMode: item.trackingMode,
        initialQuantity: "",
        stockQuantity: "",
        refillAlert: item.refillAlert ? "true" : "false",
        remarks: item.remarks,
        parentItemId: item.parentItemId ? String(item.parentItemId) : "",
      });
    } else {
      setFormData(EMPTY_FORM);
    }
  }, [item, variant]);

  const validationError = useMemo(() => {
    if (variant === "view") return null;

    if (!formData.name.trim()) return t("items.nameRequired");

    if (formData.price === "" || Number.isNaN(Number(formData.price))) {
      return t("items.priceRequired");
    }

    if (Number(formData.price) <= 0) return t("items.invalidPrice");

    // The API validates initialQuantity / stockQuantity with IsPositive()
    if (
      formData.initialQuantity !== "" &&
      Number(formData.initialQuantity) <= 0
    ) {
      return t("items.invalidQuantity");
    }

    if (formData.stockQuantity !== "" && Number(formData.stockQuantity) <= 0) {
      return t("items.invalidStockQuantity");
    }

    return null;
  }, [variant, formData, t]);

  const hasInput =
    formData.name.length > 0 ||
    formData.price.length > 0 ||
    formData.brand.length > 0 ||
    formData.type.length > 0;

  const visibleError = formError ?? (hasInput ? validationError : null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!onSave) return;

    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError(null);
    onSave(formData);
  };

  const getStockStatusVariant = (
    status: ReturnType<Item["getStockStatus"]>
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

  const getStockStatusLabel = (status: ReturnType<Item["getStockStatus"]>) => {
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

  const getUnitStatusVariant = (
    status: ItemUnitStatus
  ): "success" | "warning" | "destructive" | "secondary" | "outline" => {
    switch (status) {
      case "IN_STOCK":
        return "success";
      case "INSTALLED":
        return "warning";
      case "SCRAPPED":
        return "destructive";
      case "SOLD":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getUnitStatusLabel = (status: ItemUnitStatus) => {
    switch (status) {
      case "IN_STOCK":
        return t("items.unitInStock");
      case "INSTALLED":
        return t("items.unitInstalled");
      case "SOLD":
        return t("items.unitSold");
      case "RETURNED":
        return t("items.unitReturned");
      case "SCRAPPED":
        return t("items.unitScrapped");
      default:
        return status;
    }
  };

  // ---------------------------------------------------------------- view mode
  if (variant === "view" && item) {
    const status = item.getStockStatus();
    const isSerial = availability?.trackingMode === "SERIAL" || item.isSerial();

    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={t("items.itemDetails")}
        maxWidth="max-w-3xl"
        maxHeight="max-h-[90vh]"
      >
        <div className="space-y-6">
          <div className="flex items-start gap-3">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <Package className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-semibold">{item.name}</h3>
              <p className="text-sm text-muted-foreground">
                {[item.brand, item.type].filter(Boolean).join(" • ") ||
                  t("items.noBrand")}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant={getStockStatusVariant(status)}>
                {getStockStatusLabel(status)}
              </Badge>
              <Badge variant={item.isSellable ? "success" : "secondary"}>
                {item.isSellable ? t("items.sellable") : t("items.notSellable")}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <span className="text-sm text-muted-foreground">
                {t("items.price")}
              </span>
              <p className="text-sm font-medium">{formatCurrency(item.price)}</p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">
                {t("items.stockQuantity")}
              </span>
              <p className="text-sm font-medium">{item.stockQuantity}</p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">
                {t("items.lastRefilled")}
              </span>
              <p className="text-sm font-medium">
                {item.lastRefilled ? formatDate(item.lastRefilled) : "-"}
              </p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">
                {t("items.refillAlert")}
              </span>
              <p className="text-sm font-medium">
                {item.refillAlert ? t("common.yes") : t("common.no")}
              </p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">
                {t("common.createdAt")}
              </span>
              <p className="text-sm font-medium">{formatDate(item.createdAt)}</p>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">
                {t("common.updatedAt")}
              </span>
              <p className="text-sm font-medium">{formatDate(item.updatedAt)}</p>
            </div>
          </div>

          {item.remarks && (
            <div>
              <span className="text-sm text-muted-foreground">
                {t("items.remarks")}
              </span>
              <p className="text-sm">{item.remarks}</p>
            </div>
          )}

          {availability && (
            <div className="rounded-lg border p-4 space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Package className="h-4 w-4" />
                {t("items.availability")}
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">
                    {t("items.onHand")}
                  </span>
                  <p className="font-medium">{availability.onHand}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("items.buildableFromParts")}
                  </span>
                  <p className="font-medium">
                    {availability.buildableFromParts}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("items.effectiveAvailable")}
                  </span>
                  <p className="font-medium">
                    {availability.effectiveAvailable}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("items.inStockUnits")}
                  </span>
                  <p className="font-medium">{availability.inStockUnits}</p>
                </div>
              </div>
            </div>
          )}

          {/* Bill of materials */}
          <div className="rounded-lg border p-4 space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Wrench className="h-4 w-4" />
              {t("items.billOfMaterials")}
            </h4>

            {components.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("items.noComponents")}
              </p>
            ) : (
              <div className="space-y-2">
                {components.map((component) => (
                  <div
                    key={component.id}
                    className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {component.componentName ||
                          `#${component.componentItemId}`}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("items.componentQuantity")}: {component.quantity} •{" "}
                        {t("items.onHand")}: {component.onHand}
                        {component.isOptional ? ` • ${t("items.optional")}` : ""}
                      </span>
                    </div>
                    {onRemoveComponent && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() =>
                          onRemoveComponent(component.componentItemId)
                        }
                      >
                        {t("common.delete")}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {onAddComponent && componentOptions.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <CustomSelect
                  value={newComponentId}
                  onValueChange={setNewComponentId}
                  options={componentOptions}
                  placeholder={t("items.selectComponent")}
                  minWidth="w-full"
                />
                <Input
                  type="number"
                  min={1}
                  value={newComponentQuantity}
                  onChange={(e) => setNewComponentQuantity(e.target.value)}
                  className="sm:w-28"
                  aria-label={t("items.componentQuantity")}
                />
                <Button
                  type="button"
                  disabled={!newComponentId || isLoading}
                  onClick={() => {
                    onAddComponent(
                      Number(newComponentId),
                      Math.max(1, Number(newComponentQuantity) || 1)
                    );
                    setNewComponentId("");
                    setNewComponentQuantity("1");
                  }}
                >
                  {t("items.addComponent")}
                </Button>
              </div>
            )}
          </div>

          {isSerial && (
            <div className="rounded-lg border p-4 space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Package className="h-4 w-4" />
                {t("items.serializedUnits")} ({units.length})
              </h4>

              {units.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("items.noUnits")}
                </p>
              ) : (
                <div className="space-y-2">
                  {units.map((unit) => (
                    <div
                      key={unit.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm"
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">{unit.serialNumber}</span>
                        <span className="text-xs text-muted-foreground">
                          {t("items.unitStatus")}:{" "}
                          {getUnitStatusLabel(unit.status)}
                          {unit.parentUnitId
                            ? ` • ${t("items.installedIn")} #${unit.parentUnitId}`
                            : ""}
                          {unit.remarks ? ` • ${unit.remarks}` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={getUnitStatusVariant(unit.status)}>
                          {getUnitStatusLabel(unit.status)}
                        </Badge>
                        {unit.status === "IN_STOCK" && onInstallUnit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!parentUnitId || isLoading}
                            onClick={() =>
                              onInstallUnit(unit.id, Number(parentUnitId))
                            }
                          >
                            {t("items.installUnit")}
                          </Button>
                        )}
                        {unit.status === "INSTALLED" && onDetachUnit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onDetachUnit(unit.id)}
                          >
                            {t("items.detachUnit")}
                          </Button>
                        )}
                        {unit.status === "IN_STOCK" && onScrapUnit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() =>
                              onScrapUnit(unit.id, scrapReason || undefined)
                            }
                          >
                            {t("items.scrapUnit")}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {onRegisterUnits && (
                <div className="space-y-2 pt-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={newSerials}
                      onChange={(e) => setNewSerials(e.target.value)}
                      placeholder={t("items.serialsPlaceholder")}
                    />
                    <Button
                      type="button"
                      disabled={!newSerials.trim() || isLoading}
                      onClick={() => {
                        onRegisterUnits(
                          newSerials
                            .split(",")
                            .map((serial) => serial.trim())
                            .filter(Boolean)
                        );
                        setNewSerials("");
                      }}
                    >
                      {t("items.registerUnits")}
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      type="number"
                      min={1}
                      value={parentUnitId}
                      onChange={(e) => setParentUnitId(e.target.value)}
                      placeholder={t("items.parentUnitId")}
                      className="sm:w-48"
                      aria-label={t("items.parentUnitId")}
                    />
                    <Input
                      value={scrapReason}
                      onChange={(e) => setScrapReason(e.target.value)}
                      placeholder={t("items.scrapReason")}
                      aria-label={t("items.scrapReason")}
                    />
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {t("items.unitsHint")}
                  </p>
                </div>
              )}
            </div>
          )}

          {item.subItems.length > 0 && (
            <div className="rounded-lg border p-4 space-y-2">
              <h4 className="text-sm font-medium">{t("items.subItems")}</h4>
              {item.subItems.map((subItem) => (
                <div
                  key={subItem.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{subItem.name}</span>
                  <span className="text-muted-foreground">
                    {formatCurrency(subItem.price)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={onClose}>{t("common.close")}</Button>
          </div>
        </div>
      </Modal>
    );
  }

  // -------------------------------------------------------- create / edit form
  const formContent = (
    <>
      <div>
        <label className="block text-sm font-medium mb-1">
          {t("items.itemName")} *
        </label>
        <Input
          type="text"
          required
          value={formData.name}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, name: e.target.value }))
          }
          placeholder={t("items.enterItemName")}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">
            {t("items.brand")}
          </label>
          <Input
            type="text"
            value={formData.brand}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, brand: e.target.value }))
            }
            placeholder={t("items.enterBrand")}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            {t("items.type")}
          </label>
          <Input
            type="text"
            value={formData.type}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, type: e.target.value }))
            }
            placeholder={t("items.enterType")}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">
            {t("items.price")} *
          </label>
          <Input
            type="number"
            step="0.01"
            min="0"
            required
            value={formData.price}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, price: e.target.value }))
            }
            placeholder="0.00"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            {t("items.sellable")}
          </label>
          <CustomSelect
            value={formData.isSellable}
            onValueChange={(value) =>
              setFormData((prev) => ({
                ...prev,
                isSellable: value as "true" | "false",
              }))
            }
            options={[
              { value: "true", label: t("common.yes") },
              { value: "false", label: t("common.no") },
            ]}
            minWidth="w-full"
          />
        </div>
      </div>

      {variant === "create" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                {t("items.initialQuantity")}
              </label>
              <Input
                type="number"
                min="0"
                value={formData.initialQuantity}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    initialQuantity: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                {t("items.refillAlert")}
              </label>
              <CustomSelect
                value={formData.refillAlert}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    refillAlert: value as "true" | "false",
                  }))
                }
                options={[
                  { value: "false", label: t("common.no") },
                  { value: "true", label: t("common.yes") },
                ]}
                minWidth="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                {t("items.trackingMode")}
              </label>
              <CustomSelect
                value={formData.trackingMode}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    trackingMode: value as ItemTrackingMode,
                  }))
                }
                options={[
                  { value: "QUANTITY", label: t("items.quantityMode") },
                  { value: "SERIAL", label: t("items.serialMode") },
                ]}
                minWidth="w-full"
              />
            </div>
            {parentOptions.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("items.parentItem")}
                </label>
                <CustomSelect
                  value={formData.parentItemId}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, parentItemId: value }))
                  }
                  options={parentOptions}
                  minWidth="w-full"
                />
              </div>
            )}
          </div>
        </>
      )}

      {variant === "edit" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              {t("items.stockQuantity")}
            </label>
            <Input
              type="number"
              min="1"
              value={formData.stockQuantity}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  stockQuantity: e.target.value,
                }))
              }
              placeholder={`${item?.stockQuantity ?? 0}`}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {t("items.stockQuantityHint")}
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              {t("items.trackingMode")}
            </label>
            <CustomSelect
              value={formData.trackingMode}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  trackingMode: value as ItemTrackingMode,
                }))
              }
              options={[
                { value: "QUANTITY", label: t("items.quantityMode") },
                { value: "SERIAL", label: t("items.serialMode") },
              ]}
              minWidth="w-full"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {t("items.trackingModeHint")}
            </p>
          </div>
          {parentOptions.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-1">
                {t("items.parentItem")}
              </label>
              <CustomSelect
                value={formData.parentItemId}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, parentItemId: value }))
                }
                options={parentOptions}
                minWidth="w-full"
              />
            </div>
          )}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">
          {t("items.remarks")}
        </label>
        <Textarea
          value={formData.remarks}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, remarks: e.target.value }))
          }
          placeholder={t("items.enterRemarks")}
          rows={3}
        />
      </div>

      {visibleError && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>{visibleError}</span>
        </div>
      )}
    </>
  );

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={variant === "edit" ? t("items.editItem") : t("items.createItem")}
      formContent={formContent}
      onSubmit={handleSubmit}
      isLoading={isLoading}
      submitText={
        variant === "edit" ? t("common.update") : t("items.createItem")
      }
      loadingText={
        variant === "edit" ? t("items.updating") : t("items.creating")
      }
      cancelText={t("common.cancel")}
      submitDisabled={!!validationError}
    />
  );
};
