import type { ServiceForgeApi } from "../serviceforge/client.js";
import { toMcpErrorResult } from "../utils/errors.js";
import { getTechnicianAvailability } from "./availability.js";
import { getPartStock, reservePartForJob } from "./parts.js";

export function createToolHandlers(api: ServiceForgeApi) {
  return {
    getTechnicianAvailability: async (input: {
      jobId: unknown;
      requiredSkill: unknown;
    }) => {
      try {
        const result = await getTechnicianAvailability(api, input);
        return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
      } catch (error) {
        return toMcpErrorResult(error);
      }
    },
    getPartStock: async (input: { sku: unknown }) => {
      try {
        const result = await getPartStock(api, input);
        return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
      } catch (error) {
        return toMcpErrorResult(error);
      }
    },
    reservePartForJob: async (input: {
      sku: unknown;
      jobId: unknown;
      quantity: unknown;
    }) => {
      try {
        const result = await reservePartForJob(api, input);
        return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
      } catch (error) {
        return toMcpErrorResult(error);
      }
    },
  };
}
