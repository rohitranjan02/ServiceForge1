import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod/v3";
import { prepJobDispatch } from "./prompts/prep-job-dispatch.js";
import { createResourceHandlers } from "./resources/handlers.js";
import { ServiceForgeClient, type ServiceForgeApi } from "./serviceforge/client.js";
import { createToolHandlers } from "./tools/handlers.js";
import { toMcpErrorResult } from "./utils/errors.js";
import { requiredText } from "./validation/inputs.js";

export function createServer(
  api: ServiceForgeApi = new ServiceForgeClient(),
): McpServer {
  const server = new McpServer({
    name: "serviceforge-dispatch",
    version: "1.0.0",
  });
  const tools = createToolHandlers(api);
  const resources = createResourceHandlers(api);

  server.registerTool(
    "get_technician_availability",
    {
      description:
        "Use when a dispatcher asks whether a technician with a required skill can take a specific job. It checks the live job window and current technician assignments using the existing 45-minute travel buffer.",
      inputSchema: {
        jobId: z.string().describe("Non-empty ServiceForge job ID."),
        requiredSkill: z.string().describe("Non-empty skill required by the job."),
      },
      annotations: { readOnlyHint: true },
    },
    tools.getTechnicianAvailability,
  );

  server.registerTool(
    "get_part_stock",
    {
      description:
        "Use after SKU resolution and before reservation decisions to check whether the part exists and its current on-hand quantity.",
      inputSchema: {
        sku: z.string().describe("Non-empty SKU resolved from the parts catalogue."),
      },
      annotations: { readOnlyHint: true },
    },
    tools.getPartStock,
  );

  server.registerTool(
    "reserve_part_for_job",
    {
      description:
        "Use only after current stock has been checked and the dispatcher explicitly confirms this exact SKU, job, and quantity. This creates a ServiceForge reservation.",
      inputSchema: {
        sku: z.string().describe("Non-empty SKU."),
        jobId: z.string().describe("Non-empty ServiceForge job ID."),
        quantity: z.number().describe("Positive integer quantity to reserve."),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    tools.reservePartForJob,
  );

  server.resource(
    "parts-catalog",
    "serviceforge://catalog/parts",
    resources.partsCatalog,
  );
  server.resource(
    "dispatch-brief",
    "serviceforge://session/dispatch-brief",
    resources.dispatchBrief,
  );

  server.registerPrompt(
    "prep-job-dispatch",
    {
      description:
        "Prepare a job dispatch by checking session context, live technician availability and part stock, then asking for confirmation before any reservation.",
      argsSchema: {
        jobId: z.string().describe("Required non-empty ServiceForge job ID."),
      },
    },
    ({ jobId }) => {
      try {
        const validatedJobId = requiredText(jobId, "jobId");
        return {
          messages: [
            {
              role: "user" as const,
              content: {
                type: "text" as const,
                text: prepJobDispatch(validatedJobId),
              },
            },
          ],
        };
      } catch (error) {
        const result = toMcpErrorResult(error);
        return {
          messages: [
            {
              role: "user" as const,
              content: {
                type: "text" as const,
                text: result.content[0]?.text ?? "{}",
              },
            },
          ],
        };
      }
    },
  );

  return server;
}
