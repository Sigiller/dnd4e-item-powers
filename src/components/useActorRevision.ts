import { useEffect, useState } from "react";
import type { Dnd4eActor } from "../types/dnd4e.js";

const ITEM_HOOKS = ["createItem", "updateItem", "deleteItem"] as const;

/**
 * A number that changes whenever one of the actor's items is created, updated or deleted, so a chip shows the
 * current uses even where nothing re-renders it (a chat card, an item sheet showing another document).
 */
export function useActorRevision(actor: Dnd4eActor): number {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const onItem = (item: { parent?: { uuid?: string } | null }): void => {
      if (item.parent?.uuid === actor.uuid) setRevision((value) => value + 1);
    };
    const ids = ITEM_HOOKS.map((hook) => [hook, Hooks.on(hook, onItem as never)] as const);
    return () => {
      for (const [hook, id] of ids) Hooks.off(hook, id);
    };
  }, [actor]);
  return revision;
}
