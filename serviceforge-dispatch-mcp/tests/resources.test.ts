import assert from "node:assert/strict";
import test from "node:test";
import type { Job, ServiceForgeApi, Technician } from "../src/types/serviceforge.types.js";
import { buildDispatchBrief } from "../src/resources/dispatch-brief.resource.js";
import { buildTechniciansCatalog } from "../src/resources/technicians-catalog.resource.js";

const now = new Date(2026, 11, 7, 9, 0, 0);
const stamp = (day: number, hour: number) =>
  `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00`;

const technicians: Technician[] = [
  { id: 1, name: "Jordan Reyes", region: "North" },
  { id: 2, name: "Priya Nair", region: "South" }
];

const jobs: Job[] = [
  {
    id: 2,
    technicianId: 1,
    customerName: "Private Customer",
    startTime: stamp(7, 14),
    endTime: stamp(7, 15),
    status: "SCHEDULED"
  },
  {
    id: 3,
    technicianId: 2,
    customerName: "Morning Customer",
    startTime: stamp(7, 10),
    endTime: stamp(7, 11),
    status: "SCHEDULED"
  },
  {
    id: 4,
    technicianId: 2,
    customerName: "Tomorrow Customer",
    startTime: stamp(8, 14),
    endTime: stamp(8, 15),
    status: "SCHEDULED"
  },
  {
    id: 5,
    technicianId: 2,
    customerName: "Cancelled Customer",
    startTime: stamp(7, 14),
    endTime: stamp(7, 15),
    status: "CANCELLED"
  }
];

const api: ServiceForgeApi = {
  async getTechnicians() {
    return technicians;
  },
  async getTechnicianJobs(technicianId) {
    return jobs.filter((job) => job.technicianId === technicianId);
  },
  async getTechnicianAvailability(jobId, technicianId, windowStart, windowEnd) {
    return {
      jobId,
      technicianId,
      available: true,
      reason: "Technician is available for the requested time window.",
      travelBufferMinutes: 45,
      conflictingJobStart: null,
      conflictingJobEnd: null
    };
  }
};

test("technician catalogue contains only current backend technician fields", async () => {
  assert.deepEqual(await buildTechniciansCatalog(api), {
    technicians: [
      { technicianId: "1", name: "Jordan Reyes", region: "North" },
      { technicianId: "2", name: "Priya Nair", region: "South" }
    ]
  });
});

test("dispatch brief contains only scheduled afternoon jobs and no customer data", async () => {
  const brief = await buildDispatchBrief(api, now);
  const serialized = JSON.stringify(brief);

  assert.deepEqual(brief.scheduledJobsThisAfternoon, [{
    jobId: "2",
    assignedTechnicianId: "1",
    windowStart: stamp(7, 14),
    windowEnd: stamp(7, 15),
    status: "SCHEDULED"
  }]);
  assert.equal(serialized.includes("Private Customer"), false);
  assert.equal(serialized.includes("Tomorrow Customer"), false);
  assert.equal(serialized.includes("Morning Customer"), false);
  assert.ok(Buffer.byteLength(serialized, "utf8") < 2_048);
});
