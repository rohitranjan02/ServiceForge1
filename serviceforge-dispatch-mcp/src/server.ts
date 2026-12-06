import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ServiceForgeApi } from "./types/serviceforge.types.js";
import {
  availabilityInputSchema,
  availabilityOutputSchema,
  technicianJobsInputSchema,
  technicianJobsOutputSchema,
  techniciansOutputSchema
} from "./schemas/tool-schemas.js";
import { ServiceForgeRequestError } from "./utils/error-handler.js";
import { buildDispatchBrief } from "./resources/dispatch-brief.resource.js";
import { buildTechniciansCatalog } from "./resources/technicians-catalog.resource.js";
import { buildPrepJobDispatchPrompt } from "./prompts/prep-job-dispatch.prompt.js";

function failure(error: unknown) {
  const message = error instanceof ServiceForgeRequestError
    ? error.message
    : error instanceof Error
      ? error.message
      : "Unexpected ServiceForge error.";
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

export function createServer(api: ServiceForgeApi): McpServer {
  const server = new McpServer({
    name: "serviceforge-dispatch-mcp",
    version: "1.0.0"
  });

  server.registerTool(
    "get_technician_availability",
    {
      description: "Check a technician against an existing scheduled job's exact window using ServiceForge's 45-minute travel-buffer rule. Read-only; does not assign or modify a job.",
      inputSchema: {
        jobId: availabilityInputSchema.shape.jobId,
        technicianId: availabilityInputSchema.shape.technicianId,
        windowStart: availabilityInputSchema.shape.windowStart,
        windowEnd: availabilityInputSchema.shape.windowEnd
      },
      outputSchema: availabilityOutputSchema.shape
    },
    async (input) => {
      const validation = availabilityInputSchema.safeParse(input);
      if (!validation.success) {
        return failure(new Error(validation.error.issues[0]?.message ?? "Invalid availability input."));
      }
      try {
        const result = await api.getTechnicianAvailability(
          validation.data.jobId,
          Number(validation.data.technicianId),
          validation.data.windowStart,
          validation.data.windowEnd
        );
        return { structuredContent: { ...result }, content: [{ type: "text", text: JSON.stringify(result) }] };
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    "list_technicians",
    {
      description: "List technicians from the current ServiceForge backend, including only their ID, name, and region. Does not infer skills.",
      inputSchema: {},
      outputSchema: techniciansOutputSchema.shape
    },
    async () => {
      try {
        const result = await buildTechniciansCatalog(api);
        return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    "get_technician_jobs",
    {
      description: "List a technician's existing jobs without exposing customer names.",
      inputSchema: technicianJobsInputSchema.shape,
      outputSchema: technicianJobsOutputSchema.shape
    },
    async (input) => {
      try {
        const technicianId = Number(input.technicianId);
        const jobs = await api.getTechnicianJobs(technicianId);
        const result = {
          technicianId: String(technicianId),
          jobs: jobs.map((job) => ({
            jobId: String(job.id),
            windowStart: job.startTime,
            windowEnd: job.endTime,
            status: job.status
          }))
        };
        return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerResource(
    "technicians-catalog",
    "serviceforge://catalog/technicians",
    { description: "Current technician IDs, names, and regions from ServiceForge.", mimeType: "application/json" },
    async (uri) => ({
      contents: [{
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(await buildTechniciansCatalog(api))
      }]
    })
  );

  server.registerResource(
    "dispatch-brief",
    "serviceforge://session/dispatch-brief",
    { description: "Compact snapshot of scheduled jobs this afternoon and current technicians.", mimeType: "application/json" },
    async (uri) => ({
      contents: [{
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(await buildDispatchBrief(api))
      }]
    })
  );

  server.registerPrompt(
    "prep-job-dispatch",
    {
      description: "Prepare a live dispatch review for a scheduled ServiceForge job.",
      argsSchema: { jobId: availabilityInputSchema.shape.jobId }
    },
    ({ jobId }) => ({
      messages: [{ role: "user", content: { type: "text", text: buildPrepJobDispatchPrompt(jobId) } }]
    })
  );

  return server;
}
