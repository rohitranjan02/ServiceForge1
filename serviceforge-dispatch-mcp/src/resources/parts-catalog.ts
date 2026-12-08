import type { Part } from "../models/domain.js";
import type { ServiceForgeApi } from "../serviceforge/client.js";

export async function readPartsCatalog(api: ServiceForgeApi): Promise<Part[]> {
  return (await api.listParts()).map(({ sku, name, quantityOnHand }) => ({
    sku,
    name,
    quantityOnHand,
  }));
}
