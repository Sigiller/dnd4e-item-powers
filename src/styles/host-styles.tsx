import { createRoot } from "react-dom/client";
import { createGlobalStyle } from "styled-components";
import { CHAT_HOST_CLASS } from "../chat/mount.js";
import { IMAGE_HOST_CLASS } from "../inventory/mount.js";
import { SPENT_ENTRY_CLASS } from "../inventory/power-menu.js";
import { PANEL_HOST_CLASS } from "../item-sheet/mount.js";

/** Layout of the hosts this module places in system markup (their content is styled by the components). */
const GlobalHostStyles = createGlobalStyle`
  .item-image:has(> .${IMAGE_HOST_CLASS}) {
    position: relative;
    overflow: visible;
  }

  /* Every power of the item is spent: the image (badge included) goes black and white. */
  .item-image:has(> .${IMAGE_HOST_CLASS} [data-spent="true"]) {
    filter: grayscale(1);
  }

  /* A spent power in the power menu of an item image. */
  #context-menu .context-item.${SPENT_ENTRY_CLASS} {
    opacity: 0.5;
  }

  .${PANEL_HOST_CLASS} {
    flex: 0 0 auto;
  }

  .${CHAT_HOST_CLASS} {
    margin: 4px 0;
  }
`;

export const HostStyles = {
  /** Mount the global rules once, from a root of their own. */
  mount(): void {
    const container = document.createElement("div");
    container.hidden = true;
    document.body.append(container);
    createRoot(container).render(<GlobalHostStyles />);
  },
};
