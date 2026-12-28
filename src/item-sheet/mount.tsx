import { ItemPowersPanel } from "../components/ItemPowersPanel.js";
import { CSS_PREFIX } from "../constants.js";
import { renderPortals, ensureHost } from "../portals.js";
import { asDnd4eItem, isPhysicalItem } from "../types/dnd4e.js";

export const PANEL_HOST_CLASS = `${CSS_PREFIX}-item-panel`;

interface SheetLike {
  document?: unknown;
}

/**
 * Add the "Item Powers" block under the header of an owned physical item's sheet. The host sits beside the
 * sheet's parts, so a partial re-render keeps it and only the portal re-renders.
 */
export function mountItemPanel(app: SheetLike, element: HTMLElement): void {
  const item = asDnd4eItem(app.document);
  if (!item?.actor || !isPhysicalItem(item)) return;
  const header = element.querySelector<HTMLElement>('[data-application-part="header"]');
  const parent = header?.parentElement;
  if (!header || !parent) return;
  const host = ensureHost(parent, PANEL_HOST_CLASS, (created) => header.after(created));
  renderPortals(app, [{ key: item.id, host, node: <ItemPowersPanel item={item} /> }]);
}
