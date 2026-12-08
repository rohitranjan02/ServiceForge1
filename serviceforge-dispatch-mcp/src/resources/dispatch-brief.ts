import type {
  DispatchBrief,
  Job,
  Reservation,
} from "../models/domain.js";
import type { ServiceForgeApi } from "../serviceforge/client.js";
import { McpActionError } from "../utils/errors.js";

const MAX_UTF8_BYTES = 2_048;

export async function readDispatchBrief(
  api: ServiceForgeApi,
  now = new Date(),
): Promise<DispatchBrief> {
  const [jobs, reservations] = await Promise.all([
    api.listJobs(),
    api.listReservations(),
  ]);
  const openAfternoonJobs = jobs
    .filter((job) => isOpenAfternoonJob(job, now))
    .map((job) => {
      if (!job.requiredSkill) {
        throw new McpActionError(
          "UPSTREAM_ERROR",
          `ServiceForge returned afternoon job '${job.id}' missing its required skill.`,
        );
      }
      return {
        jobId: job.id,
        requiredSkill: job.requiredSkill,
        windowStart: job.windowStart,
        windowEnd: job.windowEnd,
        status: job.status,
        ...(job.assignedTechnicianId
          ? { assignedTechnicianId: job.assignedTechnicianId }
          : {}),
      };
    });
  const openJobIds = new Set(openAfternoonJobs.map((job) => job.jobId));
  const matchingReservations = reservations
    .filter((reservation) => openJobIds.has(reservation.jobId))
    .map(({ reservationId, sku, jobId, quantity, status }) => ({
      reservationId,
      sku,
      jobId,
      quantity,
      ...(status ? { status } : {}),
    }));

  const brief: DispatchBrief = {
    openAfternoonJobs,
    reservations: matchingReservations,
  };
  const json = JSON.stringify(brief);
  if (Buffer.byteLength(json, "utf8") >= MAX_UTF8_BYTES) {
    throw new McpActionError(
      "RESOURCE_TOO_LARGE",
      "The dispatch brief exceeds the 2 KB limit; reduce the open afternoon job/reservation set before reading it.",
    );
  }
  return brief;
}

function isOpenAfternoonJob(job: Job, now: Date): boolean {
  const status = job.status.toLocaleUpperCase();
  if (status !== "OPEN" && status !== "SCHEDULED") return false;
  const start = new Date(job.windowStart);
  return (
    Number.isFinite(start.getTime()) &&
    start.getFullYear() === now.getFullYear() &&
    start.getMonth() === now.getMonth() &&
    start.getDate() === now.getDate() &&
    start.getHours() >= 12
  );
}
