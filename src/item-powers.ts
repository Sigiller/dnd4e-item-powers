/**
 * Foundry side of the item → power links: reads an actor's items into the records links.ts works on, uses a power
 * the way the Powers tab does, and stores hand-made links as a flag on the power.
 */
import { ITEM_FLAG, ITEM_POWERS_PACK, MODULE_ID } from "./constants.js";
import { formatMessage, localize } from "./i18n.js";
import {
  matchCompendiumPowers,
  resolveItemPowers,
  UNLINKED,
  unlinkedPowerIds,
  type LinkSource,
  type PhysicalItemRecord,
  type PowerRecord,
} from "./links.js";
import { rechargeUpdates } from "./power-view.js";
import { asDnd4eItem, isPhysicalItem, powerUsage, type Dnd4eActor, type Dnd4eItem } from "./types/dnd4e.js";

export interface LinkedPower {
  power: Dnd4eItem;
  source: LinkSource;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function powerRecord(power: Dnd4eItem): PowerRecord {
  return {
    id: power.id,
    name: power.name,
    powerType: power.system.powerType ?? "",
    // Read flags directly: getFlag throws for a scope that is not an active package.
    explicitItemId: stringOrNull(power.flags[MODULE_ID]?.[ITEM_FLAG]),
    originItemUuid: stringOrNull(power.flags.dnd4e?.originItem),
  };
}

function itemRecord(item: Dnd4eItem): PhysicalItemRecord {
  return { id: item.id, uuid: item.uuid, name: item.name };
}

function actorPowers(actor: Dnd4eActor): Dnd4eItem[] {
  return actor.items.contents.filter((item) => item.type === "power");
}

/** Item id → its powers, for every physical item of the actor. */
export function actorItemPowers(actor: Dnd4eActor): Map<string, LinkedPower[]> {
  const powers = actorPowers(actor);
  const items = actor.items.contents.filter(isPhysicalItem);
  const links = resolveItemPowers(items.map(itemRecord), powers.map(powerRecord));
  const result = new Map<string, LinkedPower[]>();
  for (const [itemId, itemLinks] of links) {
    const linked = itemLinks.flatMap(({ powerId, source }) => {
      const power = actor.items.get(powerId);
      return power ? [{ power, source }] : [];
    });
    if (linked.length) result.set(itemId, linked);
  }
  return result;
}

export function itemPowers(item: Dnd4eItem): LinkedPower[] {
  if (!item.actor || !isPhysicalItem(item)) return [];
  return actorItemPowers(item.actor).get(item.id) ?? [];
}

/**
 * Item-type powers of the actor that belong to no item, by name: the choices offered for a hand-made link. Other
 * powers (class, racial, basic attacks) are not offered; one can still be linked by dropping it on the item sheet.
 */
export function unlinkedPowers(actor: Dnd4eActor): Dnd4eItem[] {
  const powers = actorPowers(actor);
  const items = actor.items.contents.filter(isPhysicalItem);
  const records = powers.map(powerRecord);
  const ids = new Set(unlinkedPowerIds(resolveItemPowers(items.map(itemRecord), records), records));
  return powers
    .filter((power) => ids.has(power.id) && power.system.powerType === "item")
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Use a power exactly as a click in the Powers tab does (ActorSheet4e#_onItemRoll for a power). */
export async function applyPower(actor: Dnd4eActor, power: Dnd4eItem, event: MouseEvent | KeyboardEvent): Promise<void> {
  if (!actor.isOwner) return;
  const fastForward = dnd4e.utils.isRollFastForwarded(event);
  await actor.usePower(power, { configureDialog: !fastForward, fastForward, variance: {} });
}

function powerRechargeUpdates(power: Dnd4eItem) {
  return rechargeUpdates([{ id: power.id, data: powerUsage(power), preparedMax: power.preparedMaxUses }]);
}

/** Whether the power has limited uses and fewer than its maximum left. */
export function needsRecharge(power: Dnd4eItem): boolean {
  return powerRechargeUpdates(power).length > 0;
}

/** Refill one power to its maximum uses (a manual recharge, no roll). */
export async function rechargePower(power: Dnd4eItem, label: string): Promise<void> {
  const actor = power.actor;
  const updates = powerRechargeUpdates(power);
  if (!actor || !updates.length) return;
  await actor.updateEmbeddedDocuments("Item", updates);
  ui.notifications?.info(formatMessage("DIP.Recharge.Done", { power: label }));
}

export async function linkPower(power: Dnd4eItem, itemId: string): Promise<void> {
  await power.update({ [`flags.${MODULE_ID}.${ITEM_FLAG}`]: itemId });
}

/** Remove a power from every item; UNLINKED also keeps the name match from bringing it back. */
export async function unlinkPower(power: Dnd4eItem): Promise<void> {
  await power.update({ [`flags.${MODULE_ID}.${ITEM_FLAG}`]: UNLINKED });
}

/** Copy power source data onto the actor, linked to the item. */
async function createLinkedPowers(actor: Dnd4eActor, item: Dnd4eItem, sources: Record<string, unknown>[]): Promise<Dnd4eItem[]> {
  const data = sources.map((source) => {
    const copy = foundry.utils.deepClone(source);
    delete copy._id;
    foundry.utils.setProperty(copy, `flags.${MODULE_ID}.${ITEM_FLAG}`, item.id);
    return copy;
  });
  return actor.createEmbeddedDocuments("Item", data);
}

/** Find the item's powers in the dnd-4e-compendium item powers pack and add them to the actor, linked. */
export async function importCompendiumPowers(item: Dnd4eItem): Promise<number> {
  const actor = item.actor;
  if (!actor) return 0;
  const pack = game.packs?.get(ITEM_POWERS_PACK);
  if (!pack) {
    ui.notifications?.warn(localize("DIP.Compendium.Missing"));
    return 0;
  }
  const index = await pack.getIndex();
  const matches = matchCompendiumPowers(item.name, [...index] as { _id: string; name: string }[]);
  const owned = new Set(actorPowers(actor).map((power) => power.name));
  const fresh = matches.filter((entry) => !owned.has(entry.name));
  if (!fresh.length) {
    ui.notifications?.info(formatMessage(matches.length ? "DIP.Compendium.AlreadyOwned" : "DIP.Compendium.NotFound", { item: item.name }));
    return 0;
  }
  const documents = await Promise.all(fresh.map((entry) => pack.getDocument(entry._id)));
  const sources = documents.flatMap((document) => (document ? [document.toObject() as Record<string, unknown>] : []));
  const created = await createLinkedPowers(actor, item, sources);
  ui.notifications?.info(formatMessage("DIP.Compendium.Added", { count: created.length, item: item.name }));
  return created.length;
}

/** Link a dropped power: an own power is linked in place, a power from elsewhere is copied onto the actor. */
export async function linkDroppedPower(item: Dnd4eItem, uuid: string): Promise<void> {
  const actor = item.actor;
  if (!actor) return;
  const dropped = asDnd4eItem(await fromUuid(uuid));
  if (dropped?.type !== "power") {
    ui.notifications?.warn(localize("DIP.Drop.NotPower"));
    return;
  }
  if (dropped.actor?.uuid === actor.uuid) {
    await linkPower(dropped, item.id);
    return;
  }
  await createLinkedPowers(actor, item, [dropped.toObject()]);
}
