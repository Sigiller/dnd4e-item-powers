/**
 * Stock of consumable items. dnd4e lowers a consumable's quantity only when the item itself is used
 * (Item4e#_rollConsumable); using its power (Actor4e#usePower) touches the power's own uses and nothing else. This
 * module spends the consumable the same way when its power is used. Pure, so the rules are tested.
 */

/** The part of an item this file reads. */
export interface StockItem {
  type: string;
  system: {
    consumableType?: string;
    quantity?: number | null;
    /** Charges of one item of the stack; compendium consumables have `{per: "charges", max: 1}`. */
    uses?: { value?: number | string | null; max?: number | string | null; per?: string | null };
  };
}

/** Whether using the item's power should take one item from the stack: consumables, except ammunition. */
export function usesStock(item: StockItem): boolean {
  return item.type === "consumable" && item.system.consumableType !== "ammo";
}

export function stockQuantity(item: StockItem): number {
  const quantity = Number(item.system.quantity ?? 0);
  return Number.isFinite(quantity) ? Math.max(0, Math.trunc(quantity)) : 0;
}

/** A consumable with none left: its powers cannot be used from this module's buttons. */
export function outOfStock(item: StockItem): boolean {
  return usesStock(item) && stockQuantity(item) <= 0;
}

export interface StockUpdate {
  "system.quantity"?: number;
  "system.uses.value"?: number;
}

/**
 * The update one use makes, the way Item4e#_rollConsumable spends a consumable: a charge of the current item first;
 * with its last charge spent, one item leaves the stack and the next one starts full; the last item goes to quantity 0
 * and 0 charges. `preparedMax` is Item4e#preparedMaxUses (null to read a numeric `uses.max`).
 */
export function stockUseUpdate(item: StockItem, preparedMax: number | null): StockUpdate {
  const quantity = stockQuantity(item);
  const uses = item.system.uses;
  const max = preparedMax ?? Number(uses?.max);
  if (!uses?.per || !Number.isFinite(max) || max <= 0) return { "system.quantity": Math.max(0, quantity - 1) };
  const remaining = Math.max(0, (Number(uses.value) || 0) - 1);
  if (remaining > 0) return { "system.uses.value": remaining };
  if (quantity > 1) return { "system.quantity": quantity - 1, "system.uses.value": max };
  return { "system.quantity": 0, "system.uses.value": 0 };
}

/**
 * Whether the system copies the item's powers onto the actor when it is equipped (`system.itemPowers`, a Set in a
 * document and an array in source data). Such an item needs no import from the compendium: an import would give the
 * actor a second copy as soon as the item is equipped.
 */
export function grantsSystemPowers(itemPowers: unknown): boolean {
  if (itemPowers instanceof Set) return itemPowers.size > 0;
  return Array.isArray(itemPowers) && itemPowers.length > 0;
}
