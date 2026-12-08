export function prepJobDispatch(jobId: string): string {
  return `Prepare dispatch for job ${jobId}.

1. Read serviceforge://session/dispatch-brief. Find this job and use only its stated skill, window, assignment, and reservation information. If it is absent, do not invent its details.
2. Call get_technician_availability with jobId "${jobId}" and the job's requiredSkill. Explain the result from the live response; do not infer availability.
3. Determine a likely part only if the job context supports one. Read serviceforge://catalog/parts and resolve the exact SKU from the catalogue. If the context does not identify a likely part, ask the dispatcher which part to check. Never invent a SKU.
4. Call get_part_stock for the exact resolved SKU and report its live quantity.
5. Summarize the job, availability, part/SKU, live stock, and any reservation shown in the brief. Ask the dispatcher whether to reserve a specific quantity.
6. Do not call reserve_part_for_job unless the dispatcher explicitly confirms that exact SKU, job, and quantity. If they do, call it once and report the returned reservation ID.`;
}
