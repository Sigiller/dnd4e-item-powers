import type { Dnd4eGlobal } from "./types/dnd4e.js";

declare global {
  interface CONFIG {
    DND4E: {
      abilityActivationTypes: Record<string, { label: string; labelShort: string; abbreviation: string }>;
    };
  }

  const dnd4e: Dnd4eGlobal;
}

export {};
