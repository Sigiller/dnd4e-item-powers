import { ItemPowerChips } from "../components/ItemPowerChips.js";
import { CSS_PREFIX } from "../constants.js";
import { itemPowers } from "../item-powers.js";
import { ensureHost, renderPortals } from "../portals.js";
import { asDnd4eItem, isPhysicalItem } from "../types/dnd4e.js";

export const CHAT_HOST_CLASS = `${CSS_PREFIX}-chat-powers`;

interface MessageLike {
  flags: Record<string, Record<string, unknown> | undefined>;
}

/**
 * Add the item's power chips to its chat card (the card dnd4e posts when an item is sent to chat). Only owners of
 * the item see them; the chips read the item live, so they show the current uses.
 */
export function mountChatChips(message: MessageLike, html: HTMLElement): void {
  const itemUuid = message.flags.dnd4e?.itemUuid;
  if (typeof itemUuid !== "string") return;
  const item = asDnd4eItem(fromUuidSync(itemUuid, { strict: false }));
  if (!item?.actor?.isOwner || !isPhysicalItem(item) || !itemPowers(item).length) return;
  const card = html.querySelector(".chat-card.item-card");
  const footer = card?.querySelector(":scope > .card-footer");
  if (!card) return;
  const host = ensureHost(footer ?? card, CHAT_HOST_CLASS, (created) => (footer ? footer.prepend(created) : card.append(created)));
  renderPortals(html, [{ key: item.id, host, node: <ItemPowerChips item={item} usePrefix /> }]);
}
