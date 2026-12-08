import type {
  PartStock,
  ReservationResult,
} from "../models/domain.js";
import type { ServiceForgeApi } from "../serviceforge/client.js";
import {
  McpActionError,
  ServiceForgeHttpError,
} from "../utils/errors.js";
import { positiveInteger, requiredText } from "../validation/inputs.js";

export async function getPartStock(
  api: ServiceForgeApi,
  input: { sku: unknown },
): Promise<PartStock> {
  const sku = requiredText(input.sku, "sku", "SKU");
  try {
    const part = await api.getPart(sku);
    return {
      ...part,
      available: part.quantityOnHand > 0,
    };
  } catch (error) {
    if (error instanceof ServiceForgeHttpError && error.status === 404) {
      throw await unknownSkuError(api, sku);
    }
    throw error;
  }
}

export async function reservePartForJob(
  api: ServiceForgeApi,
  input: { sku: unknown; jobId: unknown; quantity: unknown },
): Promise<ReservationResult> {
  const sku = requiredText(input.sku, "sku", "SKU");
  const jobId = requiredText(input.jobId, "jobId");
  const quantity = positiveInteger(input.quantity);

  try {
    const part = await api.getPart(sku);
    if (part.quantityOnHand < quantity) {
      throw new McpActionError(
        "INSUFFICIENT_STOCK",
        `insufficient stock for ${sku}: requested ${quantity}, on hand ${part.quantityOnHand}`,
      );
    }
    const reservation = await api.reservePart(sku, jobId, quantity);
    return {
      reservationCreated: true,
      reservationId: reservation.reservationId,
      sku: reservation.sku,
      jobId: reservation.jobId,
    };
  } catch (error) {
    if (error instanceof ServiceForgeHttpError && error.status === 404) {
      if (/sku|part/i.test(error.message)) {
        throw await unknownSkuError(api, sku);
      }
      throw new McpActionError(
        "UNKNOWN_JOB",
        `unknown job '${jobId}'. Verify the job ID in ServiceForge.`,
        "jobId",
      );
    }
    if (error instanceof ServiceForgeHttpError && error.status === 409) {
      throw new McpActionError(
        "INSUFFICIENT_STOCK",
        error.message.includes("insufficient stock")
          ? error.message
          : `insufficient stock for ${sku}: requested ${quantity}, on hand unavailable`,
      );
    }
    throw error;
  }
}

async function unknownSkuError(
  api: ServiceForgeApi,
  sku: string,
): Promise<McpActionError> {
  let knownSkus: string[] = [];
  let catalogUnavailable = false;
  try {
    knownSkus = (await api.listParts()).map((part) => part.sku).sort();
  } catch {
    catalogUnavailable = true;
  }
  const known = knownSkus.length
    ? `; known SKUs are ${knownSkus.join(", ")}`
    : catalogUnavailable
      ? "; the parts catalogue could not be loaded"
      : "";
  return new McpActionError(
    "UNKNOWN_SKU",
    `unknown sku '${sku}'${known}`,
    "sku",
  );
}
