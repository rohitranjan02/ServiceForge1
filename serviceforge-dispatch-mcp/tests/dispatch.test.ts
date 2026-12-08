import { describe, expect, it } from "vitest";
import type { Job, Part, Reservation, Technician } from "../src/models/domain.js";
import { prepJobDispatch } from "../src/prompts/prep-job-dispatch.js";
import { readDispatchBrief } from "../src/resources/dispatch-brief.js";
import { readPartsCatalog } from "../src/resources/parts-catalog.js";
import { ServiceForgeClient } from "../src/serviceforge/client.js";
import { getTechnicianAvailability } from "../src/tools/availability.js";
import { getPartStock, reservePartForJob } from "../src/tools/parts.js";
import {
  McpActionError,
  ServiceForgeHttpError,
  toMcpErrorResult,
} from "../src/utils/errors.js";

const requested: Job = {
  id: "J-104",
  requiredSkill: "HVAC",
  windowStart: "2026-12-08T13:00:00",
  windowEnd: "2026-12-08T14:00:00",
  status: "SCHEDULED",
};

function apiStub(overrides: Partial<{
  getJob: (id: string) => Promise<Job>;
  listJobs: () => Promise<Job[]>;
  listTechnicians: () => Promise<Technician[]>;
  listTechnicianJobs: (id: string) => Promise<Job[]>;
  listParts: () => Promise<Part[]>;
  getPart: (sku: string) => Promise<Part>;
  listReservations: () => Promise<Reservation[]>;
  reservePart: (sku: string, jobId: string, quantity: number) => Promise<Reservation>;
}> = {}) {
  return {
    getJob: overrides.getJob ?? (async () => requested),
    listJobs: overrides.listJobs ?? (async () => []),
    listTechnicians:
      overrides.listTechnicians ??
      (async () => [
        { id: "1", name: "Alex Rivera", skills: ["HVAC"] },
        { id: "2", name: "Jordan Blake", skills: ["Plumbing"] },
      ]),
    listTechnicianJobs: overrides.listTechnicianJobs ?? (async () => []),
    listParts: overrides.listParts ?? (async () => []),
    getPart:
      overrides.getPart ??
      (async () => ({
        sku: "CMP-CLUTCH",
        name: "Compressor Clutch",
        quantityOnHand: 2,
      })),
    listReservations: overrides.listReservations ?? (async () => []),
    reservePart:
      overrides.reservePart ??
      (async (sku, jobId, quantity) => ({
        reservationId: "R-123",
        sku,
        jobId,
        quantity,
      })),
  };
}

describe("technician availability", () => {
  it("returns qualified available technicians and blocks a job inside the 45-minute buffer", async () => {
    const api = apiStub({
      listTechnicianJobs: async (id) =>
        id === "1"
          ? [
              {
                id: "J-OLD",
                windowStart: "2026-12-08T12:30:00",
                windowEnd: "2026-12-08T12:45:00",
                status: "SCHEDULED",
              },
            ]
          : [],
    });

    const result = await getTechnicianAvailability(api, {
      jobId: "J-104",
      requiredSkill: "HVAC",
    });

    expect(result.availableTechnicians).toEqual([]);
    expect(result.blockedTechnicians[0]?.id).toBe("1");
    expect(result.blockedTechnicians[0]?.reason).toContain("45-minute");
  });

  it("rejects an empty job ID before requesting the backend", async () => {
    const api = apiStub({
      getJob: async () => {
        throw new Error("should not be called");
      },
    });
    await expect(
      getTechnicianAvailability(api, { jobId: " ", requiredSkill: "HVAC" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      field: "jobId",
    });
  });

  it("maps an unknown target job to a structured actionable error", async () => {
    const api = apiStub({
      getJob: async () => {
        throw new ServiceForgeHttpError(
          404,
          "Requested ServiceForge record was not found.",
        );
      },
    });
    await expect(
      getTechnicianAvailability(api, {
        jobId: "J-404",
        requiredSkill: "HVAC",
      }),
    ).rejects.toMatchObject({
      code: "UNKNOWN_JOB",
      message: "unknown job 'J-404'. Verify the job ID in ServiceForge.",
    });
  });

  it("rejects a skill that differs from the ServiceForge job requirement", async () => {
    await expect(
      getTechnicianAvailability(apiStub(), {
        jobId: "J-104",
        requiredSkill: "Electrical",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      field: "requiredSkill",
    });
  });

  it("checks only the assigned technician when the job already has an assignment", async () => {
    const api = apiStub({
      getJob: async () => ({
        ...requested,
        assignedTechnicianId: "2",
      }),
    });
    const result = await getTechnicianAvailability(api, {
      jobId: "J-104",
      requiredSkill: "HVAC",
    });
    expect(result.availableTechnicians).toEqual([]);
    expect(result.blockedTechnicians).toEqual([
      {
        id: "2",
        name: "Jordan Blake",
        reason: "Does not have the required skill 'HVAC'.",
      },
    ]);
  });
});

describe("parts", () => {
  it("returns live stock, with available false for zero on-hand", async () => {
    const result = await getPartStock(
      apiStub({
        getPart: async () => ({
          sku: "CMP-CLUTCH",
          name: "Compressor Clutch",
          quantityOnHand: 0,
        }),
      }),
      { sku: "CMP-CLUTCH" },
    );
    expect(result).toEqual({
      sku: "CMP-CLUTCH",
      name: "Compressor Clutch",
      quantityOnHand: 0,
      available: false,
    });
  });

  it("maps an unknown SKU and includes known catalogue SKUs", async () => {
    const api = apiStub({
      getPart: async () => {
        throw new ServiceForgeHttpError(
          404,
          "Requested ServiceForge record was not found.",
        );
      },
      listParts: async () => [
        { sku: "CMP-CLUTCH", name: "Compressor Clutch", quantityOnHand: 1 },
        { sku: "FLT-16", name: "Filter", quantityOnHand: 4 },
      ],
    });
    await expect(getPartStock(api, { sku: "CMP-XX" })).rejects.toMatchObject({
      code: "UNKNOWN_SKU",
      message: "unknown sku 'CMP-XX'; known SKUs are CMP-CLUTCH, FLT-16",
    });
  });

  it("validates quantity before any backend call", async () => {
    const api = apiStub({
      getPart: async () => {
        throw new Error("should not be called");
      },
    });
    await expect(
      reservePartForJob(api, {
        sku: "CMP-CLUTCH",
        jobId: "J-104",
        quantity: 0,
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: "Quantity must be greater than zero.",
    });
  });

  it("checks current stock before creating the reservation", async () => {
    let writeCount = 0;
    const api = apiStub({
      reservePart: async (sku, jobId, quantity) => {
        writeCount++;
        return { reservationId: "R-1", sku, jobId, quantity };
      },
    });
    const result = await reservePartForJob(api, {
      sku: "CMP-CLUTCH",
      jobId: "J-104",
      quantity: 2,
    });
    expect(writeCount).toBe(1);
    expect(result).toEqual({
      reservationCreated: true,
      reservationId: "R-1",
      sku: "CMP-CLUTCH",
      jobId: "J-104",
    });
  });

  it("does not reserve when current stock is insufficient", async () => {
    let writeCount = 0;
    const api = apiStub({
      getPart: async () => ({
        sku: "CMP-CLUTCH",
        name: "Compressor Clutch",
        quantityOnHand: 1,
      }),
      reservePart: async () => {
        writeCount++;
        throw new Error("should not be called");
      },
    });
    await expect(
      reservePartForJob(api, {
        sku: "CMP-CLUTCH",
        jobId: "J-104",
        quantity: 2,
      }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_STOCK",
      message: "insufficient stock for CMP-CLUTCH: requested 2, on hand 1",
    });
    expect(writeCount).toBe(0);
  });

  it("maps a stock race returned by the reservation endpoint", async () => {
    const api = apiStub({
      getPart: async () => ({
        sku: "CMP-CLUTCH",
        name: "Compressor Clutch",
        quantityOnHand: 2,
      }),
      reservePart: async () => {
        throw new ServiceForgeHttpError(
          409,
          "insufficient stock for CMP-CLUTCH: requested 2, on hand 1",
        );
      },
    });
    await expect(
      reservePartForJob(api, {
        sku: "CMP-CLUTCH",
        jobId: "J-104",
        quantity: 2,
      }),
    ).rejects.toMatchObject({
      code: "INSUFFICIENT_STOCK",
      message: "insufficient stock for CMP-CLUTCH: requested 2, on hand 1",
    });
  });
});

describe("dispatch brief", () => {
  it("includes current open afternoon jobs and only their reservations", async () => {
    const afternoon = {
      ...requested,
      assignedTechnicianId: "1",
    };
    const unrelated = {
      ...requested,
      id: "J-105",
      windowStart: "2026-12-08T10:00:00",
      windowEnd: "2026-12-08T11:00:00",
    };
    const result = await readDispatchBrief(
      apiStub({
        listJobs: async () => [afternoon, unrelated],
        listReservations: async () => [
          {
            reservationId: "R-1",
            sku: "CMP-CLUTCH",
            jobId: "J-104",
            quantity: 1,
            status: "CONFIRMED",
          },
          {
            reservationId: "R-2",
            sku: "CMP-CLUTCH",
            jobId: "J-105",
            quantity: 1,
          },
        ],
      }),
      new Date(2026, 11, 8, 9),
    );
    expect(result.openAfternoonJobs).toHaveLength(1);
    expect(result.openAfternoonJobs[0]?.assignedTechnicianId).toBe("1");
    expect(result.reservations.map((reservation) => reservation.reservationId)).toEqual([
      "R-1",
    ]);
    expect(JSON.stringify(result)).not.toContain("customerName");
  });

  describe("catalogue, prompt, and API error handling", () => {
    it("returns only catalogue reference fields", async () => {
      const catalog = await readPartsCatalog(
        apiStub({
          listParts: async () => [
            {
              sku: "CMP-CLUTCH",
              name: "Compressor Clutch",
              quantityOnHand: 1,
            },
          ],
        }),
      );
      expect(catalog).toEqual([
        {
          sku: "CMP-CLUTCH",
          name: "Compressor Clutch",
          quantityOnHand: 1,
        },
      ]);
    });

    it("guides the workflow to obtain explicit confirmation before reservation", () => {
      const prompt = prepJobDispatch("J-104");
      expect(prompt).toContain("serviceforge://session/dispatch-brief");
      expect(prompt).toContain("get_technician_availability");
      expect(prompt).toContain("serviceforge://catalog/parts");
      expect(prompt).toContain("get_part_stock");
      expect(prompt).toContain("explicitly confirms");
      expect(prompt).toContain("Do not call reserve_part_for_job");
    });

    it("maps backend connection failures without exposing a stack", () => {
      const result = toMcpErrorResult(new TypeError("fetch failed"));
      const body = JSON.parse(result.content[0]?.text ?? "{}");
      expect(result.isError).toBe(true);
      expect(body.error.code).toBe("SERVICE_UNAVAILABLE");
      expect(body.error.message).toBe(
        "ServiceForge at localhost:8080 did not respond. Verify mvn spring-boot:run is running.",
      );
      expect(JSON.stringify(body)).not.toContain("TypeError");
    });

    it("translates backend validation responses to a safe actionable message", async () => {
      const api = new ServiceForgeClient(
        "http://localhost:8080",
        async () =>
          new Response(JSON.stringify({ message: "sensitive raw backend detail" }), {
            status: 400,
          }),
      );
      await expect(api.getPart("CMP-CLUTCH")).rejects.toMatchObject({
        message: "ServiceForge rejected the request. Check the job, SKU, and quantity.",
      });
    });

    it("normalizes the existing technician-job field names", async () => {
      const api = new ServiceForgeClient(
        "http://localhost:8080",
        async (input) => {
          const url = String(input);
          const payload = url.endsWith("/api/jobs/J-104")
            ? {
                id: "J-104",
                requiredSkill: "HVAC",
                windowStart: "2026-12-08T13:00:00",
                windowEnd: "2026-12-08T14:00:00",
                status: "SCHEDULED",
              }
            : url.endsWith("/api/technicians")
              ? [{ id: 1, name: "Alex Rivera", skills: ["HVAC"] }]
              : [
                  {
                    id: "J-OLD",
                    technicianId: 1,
                    startTime: "2026-12-08T09:00:00",
                    endTime: "2026-12-08T10:00:00",
                    status: "SCHEDULED",
                  },
                ];
          return new Response(JSON.stringify(payload), { status: 200 });
        },
      );
      const result = await getTechnicianAvailability(api, {
        jobId: "J-104",
        requiredSkill: "HVAC",
      });
      expect(result.availableTechnicians).toEqual([
        { id: "1", name: "Alex Rivera" },
      ]);
    });

    it("uses the specified reservation endpoint and body", async () => {
      let requestUrl = "";
      let requestInit: RequestInit | undefined;
      const api = new ServiceForgeClient(
        "http://localhost:8080",
        async (input, init) => {
          requestUrl = String(input);
          requestInit = init;
          return new Response(
            JSON.stringify({
              reservationId: "R-123",
              sku: "CMP-CLUTCH",
              jobId: "J-104",
              quantity: 1,
            }),
            { status: 201 },
          );
        },
      );
      await api.reservePart("CMP-CLUTCH", "J-104", 1);
      expect(requestUrl).toBe(
        "http://localhost:8080/api/parts/CMP-CLUTCH/reservations",
      );
      expect(requestInit?.method).toBe("POST");
      expect(requestInit?.body).toBe(
        JSON.stringify({ jobId: "J-104", quantity: 1 }),
      );
    });
  });

  it("returns an explicit error if the brief would reach 2 KB", async () => {
    const longJob = {
      ...requested,
      id: "J-".concat("x".repeat(2050)),
    };
    await expect(
      readDispatchBrief(
        apiStub({ listJobs: async () => [longJob] }),
        new Date(2026, 11, 8, 9),
      ),
    ).rejects.toBeInstanceOf(McpActionError);
  });
});
