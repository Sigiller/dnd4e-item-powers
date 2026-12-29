/**
 * Powers the dnd4e system grants with an item (`system.itemPowers`). The system copies them onto the actor only when
 * `system.equipped` changes (Item4e#_preUpdate), so an item created already equipped (most compendium weapons and
 * equipment, and every weapon and armour of an NPC: Actor4e#createEmbeddedDocuments equips them) never gets them.
 * This module copies them the same way in that case. Pure, so the rules are tested.
 */

/** UUIDs in `system.itemPowers`: a Set in a document, an array in source data. */
export function systemPowerUuids(itemPowers: unknown): string[] {
  const values = itemPowers instanceof Set ? [...(itemPowers as Set<unknown>)] : Array.isArray(itemPowers) ? itemPowers : [];
  return values.filter((value): value is string => typeof value === "string" && value.length > 0);
}

/**
 * Whether the system copies the item's powers onto the actor when it is equipped. Such an item needs no import from
 * the compendium: an import would give the actor a second copy as soon as the item is equipped.
 */
export function grantsSystemPowers(itemPowers: unknown): boolean {
  return systemPowerUuids(itemPowers).length > 0;
}

/** `flags.dnd4e.concreteItemPowerIds`: ids of the powers made for an item, or none. */
export function concretePowerIds(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
}

/** A power of the actor, as far as the duplicate check reads it. */
export interface OwnedPower {
  name: string;
  /** `flags.dnd4e.originItem`: uuid of the item the system copied the power for. */
  originItem: string | null;
  /** `flags.dnd4e.sourceId`: uuid of the power it was copied from. */
  sourceId: string | null;
}

export interface GrantState {
  itemUuid: string;
  equipped: boolean;
  itemPowers: unknown;
  /** `flags.dnd4e.concreteItemPowerIds` of the item: the powers the system (or this module) made for it. */
  concreteIds: unknown;
  actorPowers: OwnedPower[];
  /** Name of the power a uuid points to, or null when it does not resolve. */
  sourceName: (uuid: string) => string | null;
}

/**
 * The uuids of the item's system powers to copy now: none unless the item is equipped and nothing was ever made for
 * it (no `concreteItemPowerIds`, no power whose `originItem` is this item). Powers the actor already has, from the same
 * source or by the same name (imported earlier, or added by hand), and links that do not resolve, are left out.
 */
export function missingSystemPowers(state: GrantState): string[] {
  if (!state.equipped) return [];
  if (concretePowerIds(state.concreteIds).length > 0) return [];
  if (state.actorPowers.some((power) => power.originItem === state.itemUuid)) return [];
  const sources = new Set(state.actorPowers.map((power) => power.sourceId).filter(Boolean));
  const names = new Set(state.actorPowers.map((power) => power.name));
  return systemPowerUuids(state.itemPowers).filter((uuid) => {
    const name = state.sourceName(uuid);
    return name !== null && !sources.has(uuid) && !names.has(name);
  });
}
