import type { ShopOsApi } from "@shopos/core/commands";

declare global {
  // Adds window.shopos to the browser's own Window type (declaration merging): the name must stay Window
  // eslint-disable-next-line @typescript-eslint/naming-convention
  interface Window {
    shopos: ShopOsApi;
  }
}
export {};
