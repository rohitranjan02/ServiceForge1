import type { ServiceForgeApi } from "../serviceforge/client.js";
import { toMcpErrorResult } from "../utils/errors.js";
import { readDispatchBrief } from "./dispatch-brief.js";
import { readPartsCatalog } from "./parts-catalog.js";

export function createResourceHandlers(api: ServiceForgeApi) {
  return {
    partsCatalog: async (uri: URL) => {
      try {
        const value = await readPartsCatalog(api);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(value),
            },
          ],
        };
      } catch (error) {
        const result = toMcpErrorResult(error);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: result.content[0]?.text ?? "{}",
            },
          ],
        };
      }
    },
    dispatchBrief: async (uri: URL) => {
      try {
        const value = await readDispatchBrief(api);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(value),
            },
          ],
        };
      } catch (error) {
        const result = toMcpErrorResult(error);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: result.content[0]?.text ?? "{}",
            },
          ],
        };
      }
    },
  };
}
