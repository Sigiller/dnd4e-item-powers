/**
 * Workaround for a dnd4e 0.9.3 bug: deleting an item that still has the powers granted with it fails.
 *
 * Item4e#_preDelete deletes the item's granted powers (`flags.dnd4e.concreteItemPowerIds`). Each power's own _preDelete
 * then removes its source from the item's `system.itemPowers`, unless the power is flagged `isUnequipping` or
 * `deletingFromOrigin`; that update reaches the itemPowers branch of Item4e#_preUpdate, which deletes the same powers a
 * second time. The second delete throws `Item "<id>" does not exist!`, so the item stays, its powers are gone and its
 * `system.itemPowers` is emptied. Unequipping first avoids it, because unequipping sets `isUnequipping`.
 *
 * The same double delete happens when one granted power is deleted by hand: its _preDelete removes its source from the
 * item, and the item's update deletes the power again. The result is the one the system means (the power is gone for
 * good, so equipping the item again does not bring it back), with an error on top.
 *
 * The patch sets `deletingFromOrigin` in memory only, on the client that deletes, before the system's _preDelete runs
 * (that is the client whose power _preDelete reads the flag); nothing is written to the database for it.
 * - Deleting an item: its granted powers are flagged, so they leave the item alone.
 * - Deleting a granted power by hand: it is flagged too, and once it is deleted (hook deleteItem) the module removes its
 *   source from the item itself, when no power is left to delete twice.
 * If a delete fails anyway, the flag is set back to false.
 */
import { MODULE_ID } from "./constants.js";
import { concretePowerIds } from "./system-powers.js";

interface FlaggedDocument {
  flags: Record<string, Record<string, unknown> | undefined>;
  updateSource: (changes: Record<string, unknown>) => unknown;
}

interface PatchedItem extends FlaggedDocument {
  uuid: string;
  type: string;
  actor: { items: { get: (id: string) => FlaggedDocument | undefined } } | null;
}

interface OriginItem {
  system: { itemPowers?: Set<string> | string[] };
  update: (data: Record<string, unknown>) => Promise<unknown>;
}

type PreDelete = (this: PatchedItem, options: unknown, user: unknown) => Promise<unknown>;

const FLAG = "flags.dnd4e.deletingFromOrigin";

/** Flag the item's granted powers that are not flagged yet; returns them. */
function markPowers(item: PatchedItem): FlaggedDocument[] {
  const powers = concretePowerIds(item.flags.dnd4e?.concreteItemPowerIds).flatMap((id) => {
    const power = item.actor?.items.get(id);
    return power && power.flags.dnd4e?.deletingFromOrigin !== true ? [power] : [];
  });
  for (const power of powers) power.updateSource({ [FLAG]: true });
  return powers;
}

/** Granted powers deleted by hand on this client: power uuid → the item and the source to unlink after the delete. */
const pendingUnlinks = new Map<string, { origin: string; source: string }>();

/** A granted power deleted by hand (not by unequipping or deleting its item): flag it and remember its link. */
function markManualPowerDelete(power: PatchedItem): FlaggedDocument[] {
  const flags = power.flags.dnd4e;
  const origin = flags?.originItem;
  const source = flags?.sourceId;
  if (power.type !== "power" || typeof origin !== "string" || typeof source !== "string") return [];
  if (flags?.isUnequipping === true || flags?.deletingFromOrigin === true) return [];
  power.updateSource({ [FLAG]: true });
  pendingUnlinks.set(power.uuid, { origin, source });
  return [power];
}

/** Hook deleteItem: finish a manual delete of a granted power by removing its source from the item. */
export function onItemDeleted(document: unknown, _options: unknown, userId: string): void {
  const uuid = (document as { uuid?: unknown } | null)?.uuid;
  if (typeof uuid !== "string" || userId !== game.user?.id) return;
  const link = pendingUnlinks.get(uuid);
  if (!link) return;
  pendingUnlinks.delete(uuid);
  const origin = fromUuidSync(link.origin, { strict: false }) as OriginItem | null;
  const sources = origin?.system.itemPowers ? [...origin.system.itemPowers] : [];
  if (!origin || !sources.includes(link.source)) return;
  void origin.update({ "system.itemPowers": sources.filter((id) => id !== link.source) });
}

export function patchItemDelete(): void {
  const prototype = (CONFIG.Item.documentClass as unknown as { prototype: { _preDelete?: PreDelete } }).prototype;
  const original = prototype._preDelete;
  if (!original) {
    console.warn(`${MODULE_ID} | Item#_preDelete not found, item delete workaround not installed`);
    return;
  }
  prototype._preDelete = async function (this: PatchedItem, options: unknown, user: unknown): Promise<unknown> {
    const marked = [...markPowers(this), ...markManualPowerDelete(this)];
    try {
      return await original.call(this, options, user);
    } catch (error) {
      for (const power of marked) power.updateSource({ [FLAG]: false });
      pendingUnlinks.delete(this.uuid);
      throw error;
    }
  };
}
