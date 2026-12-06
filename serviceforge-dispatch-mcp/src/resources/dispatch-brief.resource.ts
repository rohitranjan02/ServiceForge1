import type { ServiceForgeApi } from "../types/serviceforge.types.js";
import { isTodayAfternoon } from "../utils/date-utils.js";

export async function buildDispatchBrief(api: ServiceForgeApi, now = new Date()) {
  const technicians = await api.getTechnicians();
  const jobsByTechnician = await Promise.all(
    technicians.map(async (technician) => ({
      technician,
      jobs: await api.getTechnicianJobs(technician.id)
    }))
  );

  const brief = {
    generatedAt: now.toISOString(),
    scheduledJobsThisAfternoon: jobsByTechnician.flatMap(({ technician, jobs }) =>
      jobs
        .filter((job) => job.status === "SCHEDULED" && isTodayAfternoon(job.startTime, now))
        .map((job) => ({
          jobId: String(job.id),
          assignedTechnicianId: String(technician.id),
          windowStart: job.startTime,
          windowEnd: job.endTime,
          status: job.status
        }))
    ),
    technicians: technicians.map((technician) => ({
      technicianId: String(technician.id),
      name: technician.name,
      region: technician.region
    }))
  };

  if (Buffer.byteLength(JSON.stringify(brief), "utf8") >= 2_048) {
    throw new Error("ServiceForge dispatch brief exceeds the 2 KB resource limit.");
  }
  return brief;
}
