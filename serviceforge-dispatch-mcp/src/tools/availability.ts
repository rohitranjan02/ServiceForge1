import type {
  Job,
  Technician,
  TechnicianAvailability,
} from "../models/domain.js";
import type { ServiceForgeApi } from "../serviceforge/client.js";
import { McpActionError, ServiceForgeHttpError } from "../utils/errors.js";
import { requiredText } from "../validation/inputs.js";

const TRAVEL_BUFFER_MINUTES = 45;

export async function getTechnicianAvailability(
  api: ServiceForgeApi,
  input: { jobId: unknown; requiredSkill: unknown },
): Promise<TechnicianAvailability> {
  const jobId = requiredText(input.jobId, "jobId");
  const requiredSkill = requiredText(input.requiredSkill, "requiredSkill");

  let targetJob: Job;
  try {
    targetJob = await api.getJob(jobId);
  } catch (error) {
    if (error instanceof ServiceForgeHttpError && error.status === 404) {
      throw new McpActionError(
        "UNKNOWN_JOB",
        `unknown job '${jobId}'. Verify the job ID in ServiceForge.`,
        "jobId",
      );
    }
    throw error;
  }
  if (!targetJob.requiredSkill) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned a job missing its required skill.",
    );
  }
  if (
    targetJob.requiredSkill.toLocaleLowerCase() !==
    requiredSkill.toLocaleLowerCase()
  ) {
    throw new McpActionError(
      "VALIDATION_ERROR",
      "The supplied requiredSkill does not match the job's ServiceForge requirement.",
      "requiredSkill",
    );
  }

  const technicians = await api.listTechnicians();
  const scopedTechnicians = targetJob.assignedTechnicianId
    ? technicians.filter(
        (technician) => technician.id === targetJob.assignedTechnicianId,
      )
    : technicians;
  if (targetJob.assignedTechnicianId && scopedTechnicians.length === 0) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      `ServiceForge job '${targetJob.id}' references an unknown assigned technician.`,
    );
  }
  const unqualifiedAssigned = targetJob.assignedTechnicianId
    ? scopedTechnicians.filter(
        (technician) => !hasSkill(technician, requiredSkill),
      )
    : [];
  const qualified = scopedTechnicians.filter((technician) =>
    hasSkill(technician, requiredSkill),
  );

  const checks = await Promise.all(
    qualified.map(async (technician) => ({
      technician,
      jobs: await api.listTechnicianJobs(technician.id),
    })),
  );

  const availableTechnicians: TechnicianAvailability["availableTechnicians"] = [];
  const blockedTechnicians: TechnicianAvailability["blockedTechnicians"] =
    unqualifiedAssigned.map((technician) => ({
      id: technician.id,
      name: technician.name,
      reason: `Does not have the required skill '${requiredSkill}'.`,
    }));
  for (const { technician, jobs } of checks) {
    const conflict = jobs.find(
      (job) => job.id !== targetJob.id && conflictsWithBuffer(targetJob, job),
    );
    if (conflict) {
      blockedTechnicians.push({
        id: technician.id,
        name: technician.name,
        reason: `Conflicts with job ${conflict.id} or its ${TRAVEL_BUFFER_MINUTES}-minute travel buffer.`,
      });
    } else {
      availableTechnicians.push({
        id: technician.id,
        name: technician.name,
      });
    }
  }

  const reasoning =
    qualified.length === 0
      ? targetJob.assignedTechnicianId
        ? `The assigned technician is not listed with the required skill '${requiredSkill}'.`
        : `No ServiceForge technician is listed with the required skill '${requiredSkill}'.`
      : `Checked ${targetJob.assignedTechnicianId ? "the assigned technician" : `${qualified.length} qualified technician(s)`} against live assignments for job ${targetJob.id} using the existing ${TRAVEL_BUFFER_MINUTES}-minute travel buffer.`;

  return { availableTechnicians, blockedTechnicians, reasoning };
}

function hasSkill(technician: Technician, requiredSkill: string): boolean {
  return technician.skills.some(
    (skill) => skill.toLocaleLowerCase() === requiredSkill.toLocaleLowerCase(),
  );
}

function conflictsWithBuffer(requested: Job, existing: Job): boolean {
  const requestedStart = new Date(requested.windowStart).getTime();
  const requestedEnd = new Date(requested.windowEnd).getTime();
  const existingStart = new Date(existing.windowStart).getTime();
  const existingEnd = new Date(existing.windowEnd).getTime();
  const bufferMs = TRAVEL_BUFFER_MINUTES * 60_000;

  if (requestedStart >= requestedEnd || existingStart >= existingEnd) {
    throw new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned an invalid job time window.",
    );
  }
  return (
    requestedStart < existingEnd + bufferMs &&
    existingStart - bufferMs < requestedEnd
  );
}
