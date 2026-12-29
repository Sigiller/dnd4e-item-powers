/**
 * Typed cast points for dnd4e documents. fvtt-types knows nothing about the system's data models, so the parts
 * this module reads are declared here and every cast goes through these helpers.
 */
import type { PowerUsageData } from "../power-view.js";

export const PHYSICAL_ITEM_TYPES = new Set(["weapon", "equipment", "consumable", "tool", "loot", "backpack"]);

export interface Dnd4eItem {
  id: string;
  uuid: string;
  name: string;
  type: string;
  img: string;
  actor: Dnd4eActor | null;
  flags: Record<string, Record<string, unknown> | undefined>;
  system: {
    equipped?: boolean;
    quantity?: number | null;
    consumableType?: string;
    /** UUIDs of the powers the system copies onto the actor on equip (a Set in a document). */
    itemPowers?: Set<string> | string[];
    powerType?: string;
    useType?: string;
    actionType?: string;
    uses?: PowerUsageData["uses"];
    rangeText?: string;
    description?: { value?: string };
  };
  preparedMaxUses: number | null;
  isOwner: boolean;
  sheet: { render: (options: { force: boolean }) => unknown } | null;
  update: (data: Record<string, unknown>) => Promise<unknown>;
  toObject: () => Record<string, unknown>;
}

export interface Dnd4eActor {
  id: string;
  uuid: string;
  name: string;
  isOwner: boolean;
  items: { contents: Dnd4eItem[]; get: (id: string) => Dnd4eItem | undefined };
  usePower: (power: Dnd4eItem, options: { configureDialog: boolean; fastForward: boolean; variance: object }) => Promise<unknown>;
  createEmbeddedDocuments: (type: "Item", data: Record<string, unknown>[]) => Promise<Dnd4eItem[]>;
  updateEmbeddedDocuments: (type: "Item", updates: object[]) => Promise<unknown>;
}

export interface Dnd4eGlobal {
  utils: { isRollFastForwarded: (event: MouseEvent | KeyboardEvent) => boolean };
}

export function asDnd4eActor(actor: unknown): Dnd4eActor | null {
  return actor && typeof actor === "object" && "items" in actor ? (actor as Dnd4eActor) : null;
}

export function asDnd4eItem(item: unknown): Dnd4eItem | null {
  return item && typeof item === "object" && "system" in item && "type" in item ? (item as Dnd4eItem) : null;
}

export function isPhysicalItem(item: Dnd4eItem): boolean {
  return PHYSICAL_ITEM_TYPES.has(item.type);
}

export function powerUsage(power: Dnd4eItem): PowerUsageData {
  return {
    useType: power.system.useType ?? "",
    actionType: power.system.actionType ?? "",
    uses: power.system.uses ?? { value: null, max: null, per: null },
  };
}
