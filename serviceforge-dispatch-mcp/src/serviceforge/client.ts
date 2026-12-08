import type { Job, Part, Reservation, Technician } from "../models/domain.js";
import {
  McpActionError,
  ServiceForgeHttpError,
} from "../utils/errors.js";

const DEFAULT_BASE_URL = "http://localhost:8080";

export interface ServiceForgeApi {
  getJob(jobId: string): Promise<Job>;
  listJobs(): Promise<Job[]>;
  listTechnicians(): Promise<Technician[]>;
  listTechnicianJobs(technicianId: string): Promise<Job[]>;
  listParts(): Promise<Part[]>;
  getPart(sku: string): Promise<Part>;
  listReservations(): Promise<Reservation[]>;
  reservePart(sku: string, jobId: string, quantity: number): Promise<Reservation>;
}

export class ServiceForgeClient implements ServiceForgeApi {
  private readonly baseUrl: string;

  constructor(
    baseUrl = process.env.SERVICEFORGE_API_BASE_URL ?? DEFAULT_BASE_URL,
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = 8_000,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  async getJob(jobId: string): Promise<Job> {
    const raw = await this.request<unknown>(`/api/jobs/${encodeURIComponent(jobId)}`);
    return normalizeJob(raw);
  }

  async listJobs(): Promise<Job[]> {
    return asArray(await this.request<unknown>("/api/jobs"), "jobs").map(normalizeJob);
  }

  async listTechnicians(): Promise<Technician[]> {
    return asArray(await this.request<unknown>("/api/technicians"), "technicians").map(
      normalizeTechnician,
    );
  }

  async listTechnicianJobs(technicianId: string): Promise<Job[]> {
    return asArray(
      await this.request<unknown>(
        `/api/technicians/${encodeURIComponent(technicianId)}/jobs`,
      ),
      "technician jobs",
    ).map(normalizeJob);
  }

  async listParts(): Promise<Part[]> {
    return asArray(await this.request<unknown>("/api/parts"), "parts").map(
      normalizePart,
    );
  }

  async getPart(sku: string): Promise<Part> {
    return normalizePart(
      await this.request<unknown>(`/api/parts/${encodeURIComponent(sku)}`),
    );
  }

  async listReservations(): Promise<Reservation[]> {
    return asArray(
      await this.request<unknown>("/api/parts/reservations"),
      "reservations",
    ).map((reservation) => normalizeReservation(reservation));
  }

  async reservePart(
    sku: string,
    jobId: string,
    quantity: number,
  ): Promise<Reservation> {
    const response = await this.request<unknown>(
      `/api/parts/${encodeURIComponent(sku)}/reservations`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId, quantity }),
      },
    );
    return normalizeReservation(response, { sku, jobId, quantity });
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
      });
      const body = await parseResponse(response);
      if (!response.ok) {
        throw new ServiceForgeHttpError(
          response.status,
          safeErrorMessage(response.status, body),
          body,
        );
      }
      return body as T;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function normalizeJob(value: unknown): Job {
  const record = asRecord(value, "job");
  const id = text(record.id ?? record.jobId);
  const windowStart = text(record.windowStart ?? record.startTime);
  const windowEnd = text(record.windowEnd ?? record.endTime);
  const status = text(record.status);

  if (!id || !windowStart || !windowEnd || !status) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned a job missing its ID, time window, or status.",
    );
  }
  if (!validDate(windowStart) || !validDate(windowEnd)) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned an invalid job time window.",
    );
  }

  return {
    id,
    customerName: optionalText(record.customerName),
    requiredSkill: optionalText(record.requiredSkill),
    windowStart,
    windowEnd,
    assignedTechnicianId: optionalText(
      record.assignedTechnicianId ?? record.technicianId,
    ),
    status,
  };
}

export function normalizeTechnician(value: unknown): Technician {
  const record = asRecord(value, "technician");
  const id = text(record.id);
  const name = text(record.name);
  const rawSkills = record.skills;
  let skills: string[];
  if (Array.isArray(rawSkills) && rawSkills.every((skill) => typeof skill === "string")) {
    skills = rawSkills;
  } else if (typeof rawSkills === "string") {
    skills = rawSkills.split(",").map((skill) => skill.trim()).filter(Boolean);
  } else {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned a technician missing its skills.",
    );
  }
  if (!id || !name) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned a technician missing its ID or name.",
    );
  }
  return { id, name, skills };
}

export function normalizePart(value: unknown): Part {
  const record = asRecord(value, "part");
  const sku = text(record.sku);
  const name = text(record.name);
  const quantityOnHand = Number(record.quantityOnHand);
  if (!sku || !name || !Number.isInteger(quantityOnHand) || quantityOnHand < 0) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned invalid part stock data.",
    );
  }
  return { sku, name, quantityOnHand };
}

export function normalizeReservation(
  value: unknown,
  fallback?: { sku: string; jobId: string; quantity: number },
): Reservation {
  const record = asRecord(value, "reservation");
  const reservationId = text(record.reservationId ?? record.id);
  const sku = text(record.sku) || fallback?.sku || "";
  const jobId = text(record.jobId) || fallback?.jobId || "";
  const quantity = Number(record.quantity ?? fallback?.quantity);
  if (
    !reservationId ||
    !sku ||
    !jobId ||
    !Number.isInteger(quantity) ||
    quantity < 1
  ) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned an invalid reservation response.",
    );
  }
  return {
    reservationId,
    sku,
    jobId,
    quantity,
    status: optionalText(record.status),
  };
}

function asArray(value: unknown, label: string): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const candidate = record[label];
    if (Array.isArray(candidate)) return candidate;
  }
  throw new McpActionError(
    "UPSTREAM_ERROR",
    `ServiceForge returned an invalid ${label} response.`,
  );
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new McpActionError(
    "UPSTREAM_ERROR",
    `ServiceForge returned an invalid ${label} response.`,
  );
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : undefined;
}

function validDate(value: string): boolean {
  return Number.isFinite(new Date(value).getTime());
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) return {};
  const raw = await response.text();
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned an unexpected response. Retry or check the ServiceForge API.",
    );
  }
}

function safeErrorMessage(status: number, body: unknown): string {
  const record =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const message =
    typeof record.message === "string"
      ? record.message
      : typeof record.error === "string"
        ? record.error
        : "";
  if (status === 409) {
    if (
      /^insufficient stock for [a-z0-9._-]+: requested \d+, on hand \d+$/i.test(
        message,
      )
    ) {
      return message;
    }
    return "Reservation conflicts with current stock.";
  }
  if (status === 400) {
    if (message === "Quantity must be greater than zero.") {
      return message;
    }
    return "ServiceForge rejected the request. Check the job, SKU, and quantity.";
  }
  if (status === 404) return "Requested ServiceForge record was not found.";
  return `ServiceForge request failed with status ${status}.`;
}
