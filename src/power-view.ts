import { normalizeItemName, powerItemNames } from "./links.js";

/**
 * What a power chip shows: frequency, action, remaining uses. Pure, so the labels and the "spent" rule are tested.
 */

/** The part of a dnd4e power's `system` data a chip reads. */
export interface PowerUsageData {
  useType: string;
  actionType: string;
  uses: { value: number | null; max: string | number | null; per: string | null };
}

export type Frequency = "atwill" | "encounter" | "daily" | "recharge" | "charges" | "other";

export interface PowerChipView {
  frequency: Frequency;
  /** dnd4e `ability-usage--*` colour key (the Powers tab colours its rows by `useType`). */
  colour: "atwill" | "encounter" | "daily" | "recharge" | "item" | "other";
  actionType: string;
  /** Remaining and maximum uses, or null for a power without limited uses. */
  uses: { value: number; max: number } | null;
  spent: boolean;
}

const COLOURS = new Set(["atwill", "encounter", "daily", "recharge", "item"]);

/** The power's frequency: its uses period wins over its use type (compendium item powers have useType "item"). */
export function powerFrequency(data: PowerUsageData): Frequency {
  switch (data.uses.per) {
    case "day":
      return "daily";
    case "enc":
      return "encounter";
    case "charges":
      return "charges";
    default:
      break;
  }
  switch (data.useType) {
    case "atwill":
    case "encounter":
    case "daily":
    case "recharge":
      return data.useType;
    default:
      return "other";
  }
}

/**
 * Maximum uses as a number. dnd4e keeps `uses.max` as a string formula; the actor's prepared value is passed in
 * when known (Item4e#preparedMaxUses), else a numeric string is read directly.
 */
export function maxUses(data: PowerUsageData, preparedMax: number | null): number | null {
  if (preparedMax !== null) return preparedMax > 0 ? preparedMax : null;
  const max = Number(data.uses.max);
  return Number.isFinite(max) && max > 0 ? max : null;
}

export function powerChipView(data: PowerUsageData, preparedMax: number | null): PowerChipView {
  const max = data.uses.per ? maxUses(data, preparedMax) : null;
  const uses = max === null ? null : { value: Math.max(0, Math.min(max, Number(data.uses.value ?? 0) || 0)), max };
  return {
    frequency: powerFrequency(data),
    colour: COLOURS.has(data.useType) ? (data.useType as PowerChipView["colour"]) : "other",
    actionType: data.actionType,
    uses,
    spent: uses !== null && uses.value <= 0,
  };
}

/** Filled (true) and empty (false) pips; long counters are shown as a number instead. */
export function pipStates(uses: { value: number; max: number } | null, limit = 5): boolean[] | null {
  if (!uses || uses.max > limit) return null;
  return Array.from({ length: uses.max }, (_, index) => index < uses.value);
}

/**
 * The power's name when it says more than the item's name does: compendium powers named "<Item> Power - Daily"
 * add nothing to the chip, a power linked by hand ("Battle Standard of the Hungry Blade") does.
 */
export function distinctPowerName(powerName: string, itemName: string): string | null {
  return powerItemNames(powerName).includes(normalizeItemName(itemName)) ? null : powerName;
}

export interface RechargeCandidate {
  id: string;
  data: PowerUsageData;
  preparedMax: number | null;
}

export interface RechargeUpdate {
  _id: string;
  "system.uses.value": number;
}

/** Updates that refill every power with limited uses that has fewer than its maximum left; none for full ones. */
export function rechargeUpdates(powers: RechargeCandidate[]): RechargeUpdate[] {
  return powers.flatMap(({ id, data, preparedMax }) => {
    const { uses } = powerChipView(data, preparedMax);
    return uses && uses.value < uses.max ? [{ _id: id, "system.uses.value": uses.max }] : [];
  });
}

/** A power's name without the compendium suffix: "Golden Blade Power - Daily" → "Golden Blade". */
export function powerShortName(powerName: string): string {
  const base = /^(.*?)\s+power\s*[-–—:]\s*(?:daily|encounter|at-will|at will|consumable)\s*$/i.exec(powerName)?.[1]?.trim();
  return base || powerName;
}
