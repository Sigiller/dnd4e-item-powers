import { PowerBadge } from "../components/PowerBadge.js";
import { chipLabel } from "../components/PowerChip.js";
import { CSS_PREFIX } from "../constants.js";
import { formatMessage, localize } from "../i18n.js";
import { actorItemPowers, applyPower, itemPowers, type LinkedPower } from "../item-powers.js";
import { ensureHost, renderPortals, type PortalEntry } from "../portals.js";
import { powerShortName } from "../power-view.js";
import { asDnd4eActor, type Dnd4eActor, type Dnd4eItem } from "../types/dnd4e.js";
import { openPowerPicker } from "./power-menu.js";

export const IMAGE_HOST_CLASS = `${CSS_PREFIX}-image-powers`;

interface SheetLike {
  document?: unknown;
}

/**
 * The image cell of an inventory row. The dnd4e sheet puts the cells straight in the <li>; fox-4e-styling's Fox4eSheet
 * (a subclass, the PC sheet in this campaign) wraps them in `.item-header`.
 */
function imageCell(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>(":scope > .item-header > .item-image, :scope > .item-image");
}

/**
 * Clicking the item's image uses its power, or opens a menu of its powers when it has several; Alt+click keeps the
 * system's "send to chat". The powers are read at click time, so the menu shows current uses.
 */
function bindImageClick(image: HTMLElement, actor: Dnd4eActor, item: Dnd4eItem, powers: LinkedPower[]): void {
  const first = powers[0];
  const hint = localize("DIP.Badge.AltHint");
  if (powers.length > 1) image.dataset.tooltip = `${formatMessage("DIP.Badge.Choose", { count: powers.length })}<br>${hint}`;
  else if (first) image.dataset.tooltip = `${localize("DIP.Use")}: ${powerShortName(first.power.name)} — ${chipLabel(first.power)}<br>${hint}`;
  if (image.dataset.dipBound) return;
  image.dataset.dipBound = "true";
  image.addEventListener(
    "click",
    (event) => {
      if (event.altKey) return;
      const current = itemPowers(item).map(({ power }) => power);
      const only = current.length === 1 ? current[0] : undefined;
      if (!current.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (only) void applyPower(actor, only, event);
      else void openPowerPicker(image, actor, item, current, event);
    },
    { capture: true }
  );
}

/**
 * Put a power badge on the image of each item with powers in the inventory of a dnd4e actor sheet, and make a click
 * on that image use the power. Runs on every render of the sheet; the rows are new markup each time, so hosts and
 * listeners are created again and the portals follow.
 */
export function mountInventoryChips(app: SheetLike, element: HTMLElement): void {
  const actor = asDnd4eActor(app.document);
  if (!actor) return;
  const links = actorItemPowers(actor);
  const entries: PortalEntry[] = [];
  for (const row of element.querySelectorAll<HTMLElement>(".tab.inventory li.item[data-item-id]")) {
    const itemId = row.dataset.itemId ?? "";
    const powers = links.get(itemId);
    const item = actor.items.get(itemId);
    const image = imageCell(row);
    if (!powers || !item || !image) continue;
    bindImageClick(image, actor, item, powers);
    const host = ensureHost(image, IMAGE_HOST_CLASS, (created) => image.append(created));
    entries.push({ key: itemId, host, node: <PowerBadge item={item} /> });
  }
  renderPortals(app, entries);
}
