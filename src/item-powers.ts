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
import { outOfStock, stockUseUpdate, usesStock } from "./consumables.js";
import { powerChipView, rechargeUpdates } from "./power-view.js";
import { concretePowerIds, missingSystemPowers, type OwnedPower } from "./system-powers.js";
import { asDnd4eActor, asDnd4eItem, isPhysicalItem, powerUsage, type Dnd4eActor, type Dnd4eItem } from "./types/dnd4e.js";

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

/** The physical item a power belongs to, or null for a power of no item. */
export function powerOwnerItem(power: Dnd4eItem): Dnd4eItem | null {
  const actor = power.actor;
  if (!actor) return null;
  for (const [itemId, linked] of actorItemPowers(actor)) {
    if (linked.some((link) => link.power.id === power.id)) return actor.items.get(itemId) ?? null;
  }
  return null;
}

/** The chat card dnd4e posts when an item is sent to chat, as far as this module reads and writes it. */
export interface ItemCardMessage {
  id: string;
  isOwner: boolean;
  flags: Record<string, Record<string, unknown> | undefined>;
  update: (data: Record<string, unknown>) => Promise<unknown>;
}

/** Set on an item card once a power is used from it: the use the card paid for is gone. */
const CARD_USED_FLAG = "cardUsed";

/**
 * Whether one use from this item card is already paid for. Posting a consumable's card takes one item from the
 * stack (Item4e#_rollConsumable), so the first power used from the card must not take another.
 */
export function cardPaysForUse(item: Dnd4eItem, card: ItemCardMessage): boolean {
  return usesStock(item) && card.isOwner && card.flags[MODULE_ID]?.[CARD_USED_FLAG] !== true;
}

/**
 * Whether the power cannot be used from this module's buttons: no uses left, or its consumable is used up. A card that
 * paid for a use (`paid`) makes an empty stack usable once more.
 */
export function linkedPowerSpent(item: Dnd4eItem, power: Dnd4eItem, paid = false): boolean {
  return powerChipView(powerUsage(power), power.preparedMaxUses).spent || (!paid && outOfStock(item));
}

/** The item card whose paid use the power being used takes; read by onPowerUsed while usePower runs. */
let pendingCard: { powerId: string; card: ItemCardMessage } | null = null;

/**
 * Use a power exactly as a click in the Powers tab does (ActorSheet4e#_onItemRoll for a power). A power of a used-up
 * consumable is refused. `card` is the item card the click came from, if any.
 */
export async function applyPower(actor: Dnd4eActor, power: Dnd4eItem, event: MouseEvent | KeyboardEvent, card?: ItemCardMessage): Promise<void> {
  if (!actor.isOwner) return;
  const item = powerOwnerItem(power);
  const paid = Boolean(card && item && cardPaysForUse(item, card));
  if (item && outOfStock(item) && !paid) {
    ui.notifications?.warn(formatMessage("DIP.OutOfStock", { item: item.name }));
    return;
  }
  const fastForward = dnd4e.utils.isRollFastForwarded(event);
  pendingCard = paid && card ? { powerId: power.id, card } : null;
  try {
    await actor.usePower(power, { configureDialog: !fastForward, fastForward, variance: {} });
  } finally {
    pendingCard = null;
  }
}

/**
 * Hook dnd4e.usePower: the system posted a power's card (from this module, the Powers tab or anywhere else). A power
 * of a consumable spends the consumable as using the item itself would (a charge, then an item of the stack), unless the item card it was used from already paid for it. The hook
 * runs only on the client of the user who used the power.
 */
export function onPowerUsed(document: unknown): void {
  const power = asDnd4eItem(document);
  if (power?.type !== "power" || !power.actor?.isOwner) return;
  if (pendingCard?.powerId === power.id) {
    const { card } = pendingCard;
    pendingCard = null;
    void card.update({ [`flags.${MODULE_ID}.${CARD_USED_FLAG}`]: true });
    return;
  }
  const item = powerOwnerItem(power);
  if (!item || !usesStock(item)) return;
  if (outOfStock(item)) {
    ui.notifications?.warn(formatMessage("DIP.OutOfStock", { item: item.name }));
    return;
  }
  void item.update({ ...stockUseUpdate(item, item.preparedMaxUses) });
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

function ownedPower(power: Dnd4eItem): OwnedPower {
  return {
    name: power.name,
    originItem: stringOrNull(power.flags.dnd4e?.originItem),
    sourceId: stringOrNull(power.flags.dnd4e?.sourceId),
  };
}

/** The name behind a uuid without loading it (a compendium index entry or a world document), or null. */
function sourceName(uuid: string): string | null {
  const entry = fromUuidSync(uuid, { strict: false }) as { name?: unknown } | null;
  return typeof entry?.name === "string" ? entry.name : null;
}

/** Uuids of the item's system powers (`system.itemPowers`) that its actor should have and does not (system-powers.ts). */
export function missingItemPowers(item: Dnd4eItem): string[] {
  const actor = item.actor;
  if (!actor || !isPhysicalItem(item)) return [];
  return missingSystemPowers({
    itemUuid: item.uuid,
    equipped: item.system.equipped === true,
    itemPowers: item.system.itemPowers,
    concreteIds: item.flags.dnd4e?.concreteItemPowerIds,
    actorPowers: actorPowers(actor).map(ownedPower),
    sourceName,
  });
}

/** Items being granted their powers on this client: a second call while the first runs does nothing. */
const granting = new Set<string>();

/**
 * Copy the item's missing system powers onto its actor exactly as Item4e#_preUpdate does on equip: flags
 * `dnd4e.originItem` (the item) and `dnd4e.sourceId` (the power's uuid), and the new ids in the item's
 * `flags.dnd4e.concreteItemPowerIds`, so unequipping or deleting the item removes them through the system.
 */
export async function grantMissingPowers(item: Dnd4eItem, notify = false): Promise<number> {
  const actor = item.actor;
  if (!actor?.isOwner || granting.has(item.uuid)) return 0;
  const uuids = missingItemPowers(item);
  if (!uuids.length) return 0;
  granting.add(item.uuid);
  try {
    const documents = await Promise.all(uuids.map(async (uuid) => ({ uuid, power: asDnd4eItem(await fromUuid(uuid)) })));
    const data = documents.flatMap(({ uuid, power }) => {
      if (power?.type !== "power") return [];
      const copy = power.toObject();
      delete copy._id;
      foundry.utils.setProperty(copy, "flags.dnd4e.originItem", item.uuid);
      foundry.utils.setProperty(copy, "flags.dnd4e.sourceId", uuid);
      return [copy];
    });
    if (!data.length) return 0;
    const created = await actor.createEmbeddedDocuments("Item", data);
    const before = concretePowerIds(item.flags.dnd4e?.concreteItemPowerIds);
    await item.update({ "flags.dnd4e.concreteItemPowerIds": [...before, ...created.map((power) => power.id)] });
    if (notify) ui.notifications?.info(formatMessage("DIP.Grant.Done", { count: created.length, item: item.name }));
    return created.length;
  } finally {
    granting.delete(item.uuid);
  }
}

/** Hook createItem: an item created already equipped gets its system powers (only on the creating user's client). */
export function onItemCreated(document: unknown, _options: unknown, userId: string): void {
  const item = asDnd4eItem(document);
  if (!item || userId !== game.user?.id) return;
  void grantMissingPowers(item);
}

/** Hook createActor: an actor created with its items (an NPC from a compendium) gets their system powers. */
export async function onActorCreated(document: unknown, _options: unknown, userId: string): Promise<void> {
  const actor = asDnd4eActor(document);
  if (!actor || userId !== game.user?.id) return;
  for (const item of actor.items.contents.filter(isPhysicalItem)) await grantMissingPowers(item);
}
