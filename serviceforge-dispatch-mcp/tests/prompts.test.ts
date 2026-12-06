import assert from "node:assert/strict";
import test from "node:test";
import { buildPrepJobDispatchPrompt } from "../src/prompts/prep-job-dispatch.prompt.js";
import { availabilityInputSchema } from "../src/schemas/tool-schemas.js";

test("dispatch prompt uses only backend-supported evidence", () => {
  const prompt = buildPrepJobDispatchPrompt("2");

  assert.match(prompt, /serviceforge:\/\/session\/dispatch-brief/);
  assert.match(prompt, /get_technician_availability/);
  assert.match(prompt, /skill eligibility cannot be determined/);
  assert.match(prompt, /no parts catalogue, stock, reservation/);
  assert.match(prompt, /do not invent/);
});

test("availability schema rejects empty IDs, invalid dates, and reversed windows", () => {
  assert.equal(availabilityInputSchema.safeParse({
    jobId: "",
    technicianId: "1",
    windowStart: "2026-12-07T14:00:00",
    windowEnd: "2026-12-07T15:00:00"
  }).success, false);

  assert.equal(availabilityInputSchema.safeParse({
    jobId: "2",
    technicianId: "1",
    windowStart: "2026-02-31T14:00:00",
    windowEnd: "2026-12-07T15:00:00"
  }).success, false);

  assert.equal(availabilityInputSchema.safeParse({
    jobId: "2",
    technicianId: "1",
    windowStart: "2026-12-07T15:00:00",
    windowEnd: "2026-12-07T14:00:00"
  }).success, false);
});
