import { itemPowers, type ItemCardMessage } from "../item-powers.js";
import type { Dnd4eItem } from "../types/dnd4e.js";
import { PowerChip } from "./PowerChip.js";
import { ChipRow } from "./PowerChip.styles.js";
import { useActorRevision } from "./useActorRevision.js";

export interface ItemPowerChipsProps {
  item: Dnd4eItem;
  /** Start each chip with "Use" (chat cards). */
  usePrefix?: boolean;
  /** The item card the chips sit on. */
  card?: ItemCardMessage;
}

/** The item's powers as chips; renders nothing when the item has none. */
export function ItemPowerChips({ item, usePrefix = false, card }: ItemPowerChipsProps) {
  const actor = item.actor;
  // The revision re-reads the links and uses whenever one of the actor's items changes.
  useActorRevision(actor ?? NO_ACTOR);
  if (!actor) return null;
  const powers = itemPowers(item);
  if (!powers.length) return null;
  return (
    <ChipRow>
      {powers.map(({ power }) => (
        <PowerChip key={power.id} actor={actor} power={power} item={item} card={card} usePrefix={usePrefix} />
      ))}
    </ChipRow>
  );
}

/** Stand-in so the revision hook can run unconditionally for an unowned item (it never matches a real actor). */
const NO_ACTOR = { uuid: "" } as never;
