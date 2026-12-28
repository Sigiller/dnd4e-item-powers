import "styled-components";
import type { ItemPowersTheme } from "./theme.js";

declare module "styled-components" {
  export interface DefaultTheme extends ItemPowersTheme {}
}
