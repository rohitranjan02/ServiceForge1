import { z } from "zod";
import { isValidLocalDateTime, isValidWindow } from "../utils/date-utils.js";

const positiveId = z.string().regex(/^[1-9]\d*$/, "Must be a positive numeric ServiceForge ID.");
const localDateTime = z.string().refine(isValidLocalDateTime, {
  message: "Must be a valid local ISO-8601 datetime in YYYY-MM-DDTHH:mm:ss format."
});

export const availabilityInputSchema = z.object({
  jobId: positiveId,
  technicianId: positiveId,
  windowStart: localDateTime,
  windowEnd: localDateTime
}).refine((value) => isValidWindow(value.windowStart, value.windowEnd), {
  message: "windowEnd must be after windowStart.",
  path: ["windowEnd"]
});

export const technicianJobsInputSchema = z.object({
  technicianId: positiveId
});

export const availabilityOutputSchema = z.object({
  jobId: z.string(),
  technicianId: z.number().int(),
  available: z.boolean(),
  reason: z.string(),
  travelBufferMinutes: z.number().int(),
  conflictingJobStart: z.string().nullable(),
  conflictingJobEnd: z.string().nullable()
});

export const techniciansOutputSchema = z.object({
  technicians: z.array(z.object({
    technicianId: z.string(),
    name: z.string(),
    region: z.string()
  }))
});

export const technicianJobsOutputSchema = z.object({
  technicianId: z.string(),
  jobs: z.array(z.object({
    jobId: z.string(),
    windowStart: z.string(),
    windowEnd: z.string(),
    status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"])
  }))
});
