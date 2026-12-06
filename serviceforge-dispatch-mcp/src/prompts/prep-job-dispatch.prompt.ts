export function buildPrepJobDispatchPrompt(jobId: string): string {
  return [
    `Prepare dispatch information for ServiceForge job ${jobId}.`,
    "1. Read serviceforge://session/dispatch-brief. If it is unavailable, tell the dispatcher the brief could not be loaded and do not invent job or technician details.",
    `2. Find job ${jobId} in scheduledJobsThisAfternoon. If it is not present, say it is not in the current afternoon brief; do not assume it exists.`,
    "3. Use the job's actual windowStart and windowEnd. Read serviceforge://catalog/technicians for current technician records.",
    "4. The backend has no technician skills data. Do not claim anyone is skill-eligible; state that skill eligibility cannot be determined from ServiceForge data.",
    "5. Call get_technician_availability for each technician using the jobId and exact job window. Report each live result, including the 45-minute travel buffer.",
    "6. Present the job, assigned technician, technician availability results, and any data limitation. Do not expose customer information.",
    "7. This server has no parts catalogue, stock, reservation, or booking-write capability. Do not invent stock or claim to reserve or assign a job."
  ].join("\n");
}
