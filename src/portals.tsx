import type { ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { ThemeProvider } from "styled-components";
import { itemPowersTheme } from "./styles/theme.js";

export interface PortalEntry {
  key: string;
  host: HTMLElement;
  node: ReactNode;
}

/**
 * One React root per owner (a sheet, a chat message element), rendering portals into hosts placed in core or system
 * markup. The root's own container is detached; React also listens on each portal host, so a chip's
 * stopPropagation keeps the click from reaching the sheet's data-action handlers.
 */
const roots = new WeakMap<object, Root>();

export function renderPortals(owner: object, entries: PortalEntry[]): void {
  let root = roots.get(owner);
  if (!root) {
    root = createRoot(document.createElement("div"));
    roots.set(owner, root);
  }
  const target = root;
  // Commit synchronously so the sheet never paints a frame without the chips.
  flushSync(() => {
    target.render(
      <ThemeProvider theme={itemPowersTheme}>{entries.map(({ key, host, node }) => createPortal(node, host, key))}</ThemeProvider>
    );
  });
}

export function unmountPortals(owner: object): void {
  roots.get(owner)?.unmount();
  roots.delete(owner);
}

/** A host element of this module, reused when it is already in place. */
export function ensureHost(parent: Element, className: string, place: (host: HTMLElement) => void): HTMLElement {
  const existing = parent.querySelector<HTMLElement>(`:scope > .${className}`);
  if (existing) return existing;
  const host = document.createElement("div");
  host.className = className;
  place(host);
  return host;
}
