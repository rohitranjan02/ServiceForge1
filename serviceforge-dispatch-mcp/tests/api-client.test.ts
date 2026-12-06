import assert from "node:assert/strict";
import test from "node:test";
import { ServiceForgeApiClient } from "../src/clients/serviceforge-api-client.js";
import { CONNECTION_FAILURE, INTERNAL_FAILURE } from "../src/utils/error-handler.js";

test("technician list is fetched from ServiceForge", async () => {
  const fetcher: typeof fetch = async (input) => {
    assert.equal(String(input), "http://localhost:8080/api/technicians");
    return Response.json([{ id: 1, name: "Jordan Reyes", region: "North" }]);
  };
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  assert.deepEqual(await client.getTechnicians(), [
    { id: 1, name: "Jordan Reyes", region: "North" }
  ]);
});

test("unknown technician errors include the actual API identifier", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({ message: "No technician with id 987" }, { status: 404 });
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(client.getTechnicianJobs(987), /Technician '987' was not found/);
});

test("unknown job errors are distinguished from unknown technicians", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({ message: "No job with id 999" }, { status: 404 });
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(
    client.getTechnicianAvailability("999", 1, "2026-12-07T14:00:00", "2026-12-07T15:00:00"),
    /Job '999' was not found/
  );
});

test("HTTP 400 exposes the backend validation message", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({ message: "Window end must be after window start" }, { status: 400 });
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(client.getTechnicians(), /Invalid request: Window end must be after window start/);
});

test("HTTP 409 preserves the backend conflict message", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({ message: "Technician is already booked" }, { status: 409 });
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(client.getTechnicians(), /Technician is already booked/);
});

test("internal backend errors do not expose response details", async () => {
  const fetcher: typeof fetch = async () =>
    Response.json({ message: "stack trace with private details" }, { status: 500 });
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(client.getTechnicians(), (error: Error) => {
    assert.equal(error.message, INTERNAL_FAILURE);
    assert.equal(error.message.includes("stack trace"), false);
    return true;
  });
});

test("connection failures return the actionable startup message", async () => {
  const fetcher: typeof fetch = async () => {
    throw new TypeError("fetch failed");
  };
  const client = new ServiceForgeApiClient("http://localhost:8080", 5_000, fetcher);

  await assert.rejects(client.getTechnicians(), (error: Error) => {
    assert.equal(error.message, CONNECTION_FAILURE);
    return true;
  });
});
