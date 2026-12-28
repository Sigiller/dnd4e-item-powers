/**
 * Which powers belong to which physical item. Pure functions: the Foundry side turns actor items into the plain
 * records below, so the rules can be unit-tested.
 *
 * A power belongs to an item through, in order of precedence:
 *  1. an explicit link set from the item sheet (module flag on the power: an item id, or "none" to unlink);
 *  2. the dnd4e system's own link: a power the system copied from the item's `itemPowers` on equip
 *     (`flags.dnd4e.originItem` = the item's uuid);
 *  3. the name: compendium item powers are named "<Item name> Power - Daily|Encounter|At-Will|Consumable", and
 *     items carry "(Level N)" or "+N" in their names, so both sides are reduced to the item's base name.
 */

/** Value of the module flag that removes a power from every item, even one whose name matches. */
export const UNLINKED = "none";

export type LinkSource = "explicit" | "system" | "name";

export interface PhysicalItemRecord {
  id: string;
  uuid: string;
  name: string;
}

export interface PowerRecord {
  id: string;
  name: string;
  /** dnd4e `system.powerType`; only "item" powers are matched by name. */
  powerType: string;
  /** Module flag: an item id, UNLINKED, or null when the power has no explicit link. */
  explicitItemId: string | null;
  /** `flags.dnd4e.originItem`: uuid of the item the system copied this power from. */
  originItemUuid: string | null;
}

export interface PowerLink {
  powerId: string;
  source: LinkSource;
}

const QUOTES = /[«»„“”‟"'‘’]/g;
const LEVEL = /\((?:level|lvl|ур(?:овень)?\.?)\s*\d+\)/gi;
const ENHANCEMENT = /(?:^|\s)[+-]\d+(?=\s|$)/g;
const POWER_SUFFIX = /^(.*?)\s+power\s*[-–—:]\s*(?:daily|encounter|at-will|at will|consumable)\s*$/i;
const BARE_POWER_SUFFIX = /^(.*?)\s+power\s*$/i;

/** An item's base name for matching: lower case, one kind of quote, no "(Level N)" or "+N", single spaces. */
export function normalizeItemName(name: string): string {
  return name
    .toLowerCase()
    .replace(QUOTES, '"')
    .replace(LEVEL, " ")
    .replace(ENHANCEMENT, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The "(Level N)" in a name, or null. */
export function nameLevel(name: string): number | null {
  const match = /\((?:level|lvl|ур(?:овень)?\.?)\s*(\d+)\)/i.exec(name);
  return match?.[1] ? Number(match[1]) : null;
}

/**
 * Whether a power may belong to an item of the same base name: "Inferno Oil (Level 10)" takes the Level 10 power, not
 * the Level 5…30 ones, while a name without a level on either side matches any level.
 */
export function levelsAgree(itemName: string, powerName: string): boolean {
  const itemLevel = nameLevel(itemName);
  const powerLevel = nameLevel(powerName);
  return itemLevel === null || powerLevel === null || itemLevel === powerLevel;
}

/**
 * The item base names a power's name may refer to: the name itself (powers named exactly like their item), the
 * part before " Power - <frequency>", or before a trailing " Power".
 */
export function powerItemNames(powerName: string): string[] {
  const names = new Set<string>([normalizeItemName(powerName)]);
  const suffixed = POWER_SUFFIX.exec(powerName);
  const bare = suffixed ? null : BARE_POWER_SUFFIX.exec(powerName);
  const base = suffixed?.[1] ?? bare?.[1];
  if (base) names.add(normalizeItemName(base));
  names.delete("");
  return [...names];
}

/** Item id → the powers that belong to it, in the order the powers were given. */
export function resolveItemPowers(items: PhysicalItemRecord[], powers: PowerRecord[]): Map<string, PowerLink[]> {
  const result = new Map<string, PowerLink[]>();
  const add = (itemId: string, link: PowerLink): void => {
    const links = result.get(itemId) ?? [];
    links.push(link);
    result.set(itemId, links);
  };

  const itemIds = new Set(items.map((item) => item.id));
  const itemNames = new Map(items.map((item) => [item.id, item.name]));
  const byUuid = new Map(items.map((item) => [item.uuid, item.id]));
  const byName = new Map<string, string[]>();
  for (const item of items) {
    const key = normalizeItemName(item.name);
    if (!key) continue;
    byName.set(key, [...(byName.get(key) ?? []), item.id]);
  }

  for (const power of powers) {
    if (power.explicitItemId === UNLINKED) continue;
    if (power.explicitItemId !== null) {
      if (itemIds.has(power.explicitItemId)) add(power.explicitItemId, { powerId: power.id, source: "explicit" });
      continue;
    }
    const originId = power.originItemUuid ? byUuid.get(power.originItemUuid) : undefined;
    if (originId) {
      add(originId, { powerId: power.id, source: "system" });
      continue;
    }
    if (power.powerType !== "item") continue;
    const matched = new Set<string>();
    for (const name of powerItemNames(power.name)) {
      for (const itemId of byName.get(name) ?? []) {
        if (levelsAgree(itemNames.get(itemId) ?? "", power.name)) matched.add(itemId);
      }
    }
    for (const itemId of matched) add(itemId, { powerId: power.id, source: "name" });
  }
  return result;
}

/** Powers that belong to no item: the candidates offered when linking a power by hand. */
export function unlinkedPowerIds(links: Map<string, PowerLink[]>, powers: PowerRecord[]): string[] {
  const linked = new Set<string>();
  for (const itemLinks of links.values()) for (const link of itemLinks) linked.add(link.powerId);
  return powers.filter((power) => !linked.has(power.id)).map((power) => power.id);
}

/** Compendium power names that belong to the item, by the same naming rule as resolveItemPowers. */
export function matchCompendiumPowers<T extends { name: string }>(itemName: string, entries: T[]): T[] {
  const key = normalizeItemName(itemName);
  if (!key) return [];
  return entries.filter((entry) => powerItemNames(entry.name).includes(key) && levelsAgree(itemName, entry.name));
}
