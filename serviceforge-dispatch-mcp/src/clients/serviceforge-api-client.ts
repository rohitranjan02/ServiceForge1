import { z } from "zod";
import { getConfig } from "../config/config.js";
import type {
  Job,
  ServiceForgeApi,
  Technician,
  TechnicianAvailability
} from "../types/serviceforge.types.js";
import {
  CONNECTION_FAILURE,
  isConnectionFailure,
  messageForHttpError,
  ServiceForgeRequestError
} from "../utils/error-handler.js";

const technicianSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  region: z.string()
});

const jobSchema = z.object({
  id: z.number().int(),
  technicianId: z.number().int(),
  customerName: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"])
});

const availabilitySchema = z.object({
  jobId: z.string(),
  technicianId: z.number().int(),
  available: z.boolean(),
  reason: z.string(),
  travelBufferMinutes: z.number().int(),
  conflictingJobStart: z.string().nullable(),
  conflictingJobEnd: z.string().nullable()
});

const apiErrorSchema = z.object({ message: z.string().optional() });

export class ServiceForgeApiClient implements ServiceForgeApi {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    baseUrl = getConfig().baseUrl,
    timeoutMs = getConfig().timeoutMs,
    private readonly fetchImplementation: typeof fetch = fetch
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.timeoutMs = timeoutMs;
  }

  async getTechnicians(): Promise<Technician[]> {
    const data = await this.request("/api/technicians");
    return z.array(technicianSchema).parse(data);
  }

  async getTechnicianJobs(technicianId: number): Promise<Job[]> {
    const data = await this.request(`/api/technicians/${technicianId}/jobs`);
    return z.array(jobSchema).parse(data);
  }

  async getTechnicianAvailability(
    jobId: string,
    technicianId: number,
    windowStart: string,
    windowEnd: string
  ): Promise<TechnicianAvailability> {
    const query = new URLSearchParams({ jobId, windowStart, windowEnd });
    const data = await this.request(`/api/technicians/${technicianId}/availability?${query}`);
    return availabilitySchema.parse(data);
  }

  private async request(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImplementation(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs)
      });
    } catch (error) {
      if (isConnectionFailure(error)) {
        throw new ServiceForgeRequestError(CONNECTION_FAILURE, 0);
      }
      throw error;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => undefined);
      const parsed = apiErrorSchema.safeParse(body);
      throw new ServiceForgeRequestError(
        messageForHttpError(response.status, parsed.success ? parsed.data.message : undefined, path),
        response.status
      );
    }

    try {
      return await response.json();
    } catch {
      throw new Error("ServiceForge returned an invalid JSON response.");
    }
  }
}
